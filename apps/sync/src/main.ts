#!/usr/bin/env node
/**
 * prisme-sync — the CronJob binary and the command line.
 *
 * ```
 *   prisme-sync plan          read everything, decide nothing, print the diff
 *   prisme-sync apply         the same plan, executed
 *   prisme-sync               apply, which is what the CronJob runs
 *   prisme-sync adopt --plan  the adoption scan: candidates, coverage, create audit
 *   prisme-sync backfill --from <date>
 *                             completion history → per-area capacity actuals
 *   prisme-sync create --plan | --apply
 *                             drain the creation ledger: what the UI asked to
 *                             exist outward, and does not yet
 * ```
 *
 * Areas, their year weights, their mappings and the role bindings are **not**
 * set here: they are instance configuration, entered in the application
 * (Settings) and stored through the API. Until the role bindings are set, the
 * adoption scan reads the task tool alone and the backfill's declared-duration
 * tier is unavailable.
 *
 * `apply` also drains the ledger before it reconciles, in the same lock. The
 * order matters: a project created this pass has to have its external id
 * before the anchors that live in it are planned, or the reconciler places
 * them by the area mapping and the next pass moves them.
 *
 * `plan` has no side effects and is free to run at any time, including outside
 * the sync window: it is a human asking a question. `apply` honours the window
 * (docs/16-sync.md §2) and the advisory lock, so a scheduled pass and a manual
 * one cannot overlap.
 *
 * This image is the same build as prisme-api (docs/15-runtime.md §1), and the
 * force-sync button calls `reconcile` in process — the same function this file
 * calls, which is the point.
 *
 * It runs no migration. Ever.
 */
import {
  createDocToolClient,
  createFetchTransport,
  createTaskToolClient,
  type PageKind,
  type RoleBindings,
} from '@prisme/connectors';
import {
  auditCreationWriter,
  auditDocumentCreationWriter,
  auditDocumentEntryWriter,
  auditTaskToolWriter,
  createDocToolCreationWriter,
  createDocToolEntryWriter,
  createFrozenCreationWriter,
  createFrozenDocumentCreationWriter,
  createFrozenDocumentEntryWriter,
  createFrozenWriter,
  createTaskToolCreationWriter,
  createTaskToolWriter,
  type AuditOptions,
  type CreationWriter,
  type DocumentCreationWriter,
  type DocumentEntryWriter,
} from '@prisme/connectors/write';
import type { WriteAuditOrigin } from '@prisme/domain';
import { loadConfigOrExit } from '@prisme/config';
import { createDatabase, withAdvisoryLock, RECONCILER_LOCK_ID } from '@prisme/db';
import { createLogger, createMetrics, currentRunContext, withNewRun } from '@prisme/observability';
import { adopt } from './adoption/run.js';
import { createAdoptionStore } from './adoption/store.js';
import { pruneWriteAudit, writeAuditOptions } from './audit/store.js';
import { backfillFrom } from './backfill/cli.js';
import { readBindings } from './bindings.js';
import { refreshCapacity } from './capacity-refresh.js';
import { backfill } from './backfill/run.js';
import { createBackfillStore } from './backfill/store.js';
import { createMode, DEFAULT_MAX_PER_PASS } from './create/cli.js';
import { readPageStores } from './create/page-stores.js';
import { converge } from './create/run.js';
import { createCreationStore } from './create/store.js';
import { reconcileObjectivePages, type ObjectivePagesResult } from './objective-pages/run.js';
import { giveObjectivesTheirTasks } from './objective-tasks/run.js';
import { createObjectiveTaskStore } from './objective-tasks/store.js';
import { advanceObjectiveWindows, calendarDayIn } from './objective-windows/run.js';
import { readObjectiveSuccess } from './objective-success/run.js';
import { createObjectiveSuccessStore } from './objective-success/store.js';
import { createObjectiveWindowStore } from './objective-windows/store.js';
import { createObjectivePageStore } from './objective-pages/store.js';
import { createPostgresStore } from './state/postgres.js';
import { isFullPassDue, reconcile } from './run.js';
import { shouldRunNow } from './window.js';

/** sysexits-ish: 0 done, 75 temporarily unavailable (lock held), 1 failed. */
const EXIT_OK = 0;
const EXIT_LOCKED = 75;
const EXIT_FAILED = 1;

const config = loadConfigOrExit({ service: 'sync' });
const logger = createLogger({ service: 'prisme-sync', level: config.logLevel });
const metrics = createMetrics({ collectDefaults: false });

function modeFrom(
  argv: readonly string[],
): 'plan' | 'apply' | 'adopt' | 'backfill' | 'create' | undefined {
  const [command] = argv.slice(2);
  if (command === undefined || command === 'apply') return 'apply';
  if (command === 'plan') return 'plan';
  if (command === 'adopt') return 'adopt';
  if (command === 'backfill') return 'backfill';
  if (command === 'create') return 'create';
  return undefined;
}

/**
 * The creating writer, or the one that cannot reach an API — audited either
 * way (ADR-0031). A frozen writer is never called by a frozen pass, so its
 * audit stays empty; a call that reached it anyway is a defect worth a row.
 */
function creationWriter(
  transport: ReturnType<typeof createFetchTransport>,
  metrics: {
    recordRequest: (sample: { tool: string; status: string }) => void;
  },
  audit: AuditOptions,
): CreationWriter {
  return auditCreationWriter(
    config.sync.writeEnabled
      ? createTaskToolCreationWriter({
          token: config.tasktoolApiToken as string,
          baseUrl: config.tasktoolBaseUrl,
          transport,
          metrics,
        })
      : createFrozenCreationWriter(),
    audit,
  );
}

/**
 * What each kind's page store holds, for the converge pass (ADR-0030).
 *
 * A kind is addressable when its store is bound **and its database holds at
 * least one template**. Under ADR-0025 this was a set computed from the
 * bindings — store and template role both bound — and that no longer answers
 * the question: whether a database holds a template is a fact about the
 * document tool, and the template a page is sent with is resolved from what it
 * holds *now*. So this is a read, handed to the pass as a function it calls once
 * for the kinds it has pages for.
 *
 * A **read client**, not the creating writer: it runs under the write freeze as
 * well, because the plan names each page's template and `plan` is when somebody
 * wants to see it. It lists template names and nothing else — the client
 * refuses `listTemplates` on any role that does not carry `create`.
 *
 * The kinds come from the ledger rather than from a list repeated here, and
 * `PAGE_ROLE_FOR` maps them — so a fourth kind is a compile error in the
 * vocabulary, not a kind this call site forgets.
 */
function pageStoreReader(
  bindings: RoleBindings,
  transport: ReturnType<typeof createFetchTransport>,
  metrics: {
    recordRequest: (sample: { tool: string; status: string }) => void;
  },
): (kinds: ReadonlySet<PageKind>) => ReturnType<typeof readPageStores> {
  const client = createDocToolClient({
    token: config.doctoolApiToken as string,
    baseUrl: config.doctoolBaseUrl,
    bindings,
    transport,
    metrics,
  });
  return (kinds) => readPageStores(client, bindings, kinds);
}

/**
 * The document tool's creating port, frozen unless writes are enabled.
 *
 * The freeze is the *object*, not a flag, exactly as it is for the task tool —
 * and it matters at least as much here, because a page is a document somebody
 * reads rather than a row in a list. Audited either way, like the task tool's.
 */
function documentCreationWriter(
  bindings: RoleBindings,
  transport: ReturnType<typeof createFetchTransport>,
  metrics: {
    recordRequest: (sample: { tool: string; status: string }) => void;
  },
  audit: AuditOptions,
): DocumentCreationWriter {
  if (!config.sync.writeEnabled) {
    return auditDocumentCreationWriter(createFrozenDocumentCreationWriter(), audit);
  }

  return auditDocumentCreationWriter(
    createDocToolCreationWriter({
      client: createDocToolClient({
        token: config.doctoolApiToken as string,
        baseUrl: config.doctoolBaseUrl,
        bindings,
        transport,
        metrics,
      }),
    }),
    audit,
  );
}

/**
 * The document tool's editing port (ADR-0034), frozen unless writes are
 * enabled and audited either way — the same construction as the two above.
 */
function documentEntryWriter(
  client: ReturnType<typeof createDocToolClient>,
  audit: AuditOptions,
): DocumentEntryWriter {
  return auditDocumentEntryWriter(
    config.sync.writeEnabled
      ? createDocToolEntryWriter({ client })
      : createFrozenDocumentEntryWriter(),
    audit,
  );
}

/**
 * `adopt` accepts `--plan` and refuses anything else.
 *
 * The flag is redundant — this command has no other mode and cannot have one —
 * and it is required anyway, because a bare `prisme-sync adopt` reads like a
 * verb that does something. Somebody typing it at three in the morning against
 * a live workspace should have had to say the word `plan` first.
 */
function adoptIsPlanOnly(argv: readonly string[]): boolean {
  const flags = argv.slice(3);
  return flags.length === 1 && flags[0] === '--plan';
}

async function main(): Promise<number> {
  const mode = modeFrom(process.argv);
  if (mode === undefined) {
    process.stderr.write(
      'usage: prisme-sync [plan|apply|adopt --plan|backfill --from YYYY-MM-DD|create --plan|--apply]\n',
    );
    return EXIT_FAILED;
  }

  const convergeMode = mode === 'create' ? createMode(process.argv) : undefined;
  if (mode === 'create' && convergeMode === undefined) {
    process.stderr.write(
      'usage: prisme-sync create --plan | --apply\n' +
        'The mode is required: `create` on its own reads like a verb that does something,\n' +
        'and what it would do is add objects to a real workspace.\n',
    );
    return EXIT_FAILED;
  }

  const backfillStart = mode === 'backfill' ? backfillFrom(process.argv) : undefined;
  if (mode === 'backfill' && backfillStart === undefined) {
    process.stderr.write(
      'usage: prisme-sync backfill --from YYYY-MM-DD\n' +
        'The start date is required: no default is right. A short one reports a measured\n' +
        'balance factor built on a fortnight, and a long one pages years off a rate-limited API.\n',
    );
    return EXIT_FAILED;
  }

  if (mode === 'adopt' && !adoptIsPlanOnly(process.argv)) {
    process.stderr.write(
      'usage: prisme-sync adopt --plan\n' +
        'Adoption is plan-only: it proposes, and a human decides in the queue at /adoption.\n',
    );
    return EXIT_FAILED;
  }

  if (mode === 'apply') {
    const decision = shouldRunNow(
      {
        enabled: config.sync.enabled,
        windowStart: config.sync.windowStart,
        windowEnd: config.sync.windowEnd,
        timezone: config.timezone,
      },
      new Date(),
    );

    if (!decision.shouldRun) {
      // Not an error: a CronJob that fires outside the window exits clean.
      logger.info('pass skipped', { reason: decision.reason });
      return EXIT_OK;
    }
  }

  const database = createDatabase({
    connectionString: config.databaseUrl as string,
    maxConnections: 2,
    applicationName: 'prisme-sync',
  });

  const transport = createFetchTransport();
  const connectorMetrics = {
    recordRequest: (sample: { tool: string; status: string }) => {
      metrics.externalRequests.inc({ tool: sample.tool, status: sample.status });
    },
  };

  /**
   * What every writer this process holds records its calls into (ADR-0031).
   * The origin says which half of the pass made the call; the run id is the
   * one the pass's own log lines carry, so a row and a log line can be joined.
   */
  const auditFor = (origin: WriteAuditOrigin): AuditOptions =>
    writeAuditOptions(database.client, {
      origin,
      runId: currentRunContext()?.runId ?? 'run',
      now: () => new Date(),
      onRecordError: (error: unknown) => {
        logger.error('an outward write could not be recorded in the audit', { origin, error });
      },
    });

  /**
   * The adoption scan, as the `adopt` command and the daily full pass both run
   * it. The caller holds the reconciler's advisory lock.
   *
   * Plan-only by construction: it reads both tools and replaces the candidate
   * list and the takeaway mirror — prisme's own tables — and never writes
   * outward. That is why the full pass may run it with the write freeze on.
   */
  const scanAdoption = async () =>
    adopt({
      store: createAdoptionStore(database.client),
      taskClient: createTaskToolClient({
        token: config.tasktoolApiToken as string,
        baseUrl: config.tasktoolBaseUrl,
        transport,
        metrics: connectorMetrics,
      }),
      /*
       * A store the bindings do not name throws `unbound_role` from the
       * client, which `readRole` catches and reports as "not read" — so an
       * instance that has bound only some of the stores scans what it has and
       * says so, rather than failing a pass over a store it never claimed.
       */
      docClient: createDocToolClient({
        token: config.doctoolApiToken as string,
        baseUrl: config.doctoolBaseUrl,
        bindings: await readBindings(database.client),
        transport,
        metrics: connectorMetrics,
      }),
      now: () => new Date(),
      persist: true,
      ...(config.doctoolTakeawayTypeProperty === undefined
        ? {}
        : { takeawayTypeProperty: config.doctoolTakeawayTypeProperty }),
    });

  try {
    if (mode === 'adopt') {
      // The same advisory lock as a reconciler pass, and for a reason beyond
      // tidiness: the scan reads what is unbound, and a pass binding things
      // underneath it would produce a queue proposing work that was decided
      // while the scan was looking elsewhere.
      const outcome = await withAdvisoryLock(database.client, RECONCILER_LOCK_ID, async () => {
        logger.info('adoption scan started');
        return scanAdoption();
      });

      if (!outcome.acquired) {
        logger.info('a reconciler pass holds the lock; skipping rather than queueing');
        return EXIT_LOCKED;
      }
      /* c8 ignore next -- the lock was acquired, so a result exists */
      if (outcome.result === undefined) return EXIT_FAILED;

      // Instance data. Printed to a terminal, never pasted into the repository.
      process.stdout.write(`${outcome.result.report}\n`);

      logger.info('adoption scan complete', {
        queue: outcome.result.scan.queue.length,
        certain: outcome.result.scan.autoLinkable.length,
        manual: outcome.result.coverage.queue.manualRemainder,
        linkCoveragePct: outcome.result.coverage.linkCoveragePct,
        wouldCreate: outcome.result.coverage.wouldCreate.length,
      });

      // A create risk is not a failure of this command — it is the finding the
      // command exists to produce, and it exits clean so that reading it is a
      // decision rather than a broken pipeline.
      return EXIT_OK;
    }

    if (mode === 'backfill') {
      // The same advisory lock as every other pass. Not for correctness — the
      // backfill's writes are idempotent by primary key and a concurrent
      // reconciler pass could not corrupt them — but because a multi-year
      // backfill holds a rate-limited API open for minutes, and a reconciler
      // pass queued behind it is a pass that runs late rather than one that
      // fights it for quota.
      const outcome = await withAdvisoryLock(database.client, RECONCILER_LOCK_ID, async () => {
        logger.info('backfill started');
        return backfill({
          store: createBackfillStore(database.client),
          taskClient: createTaskToolClient({
            token: config.tasktoolApiToken as string,
            baseUrl: config.tasktoolBaseUrl,
            transport,
            metrics: connectorMetrics,
          }),
          /*
           * The declared-duration tier's two inputs, both now real (W13's
           * finding, closed): the client the bindings make addressable, and the
           * property name from configuration. Either being absent leaves the
           * preference order two-tier, and the report says so rather than
           * passing a two-tier estimate off as a three-tier one.
           */
          docClient: createDocToolClient({
            token: config.doctoolApiToken as string,
            baseUrl: config.doctoolBaseUrl,
            bindings: await readBindings(database.client),
            transport,
            metrics: connectorMetrics,
          }),
          ...(config.doctoolDurationProperty === undefined
            ? {}
            : { durationProperty: config.doctoolDurationProperty }),
          from: backfillStart as Date,
          now: () => new Date(),
          defaultMinutes: config.capacity.defaultTaskMinutes,
          onSlice: (progress) => {
            logger.info('window fetched', {
              window: progress.index,
              of: progress.total,
              completions: progress.fetched,
            });
          },
        });
      });

      if (!outcome.acquired) {
        logger.info('another pass holds the lock; skipping rather than queueing');
        return EXIT_LOCKED;
      }
      /* c8 ignore next -- the lock was acquired, so a result exists */
      if (outcome.result === undefined) return EXIT_FAILED;

      // Instance data — unmapped project ids and ritual names. Printed to a
      // terminal, never pasted into the repository.
      process.stdout.write(`${outcome.result.report}\n`);

      logger.info('backfill complete', {
        fetched: outcome.result.fetched,
        fromActivityLogOnly: outcome.result.fromLogOnly,
        attributed: outcome.result.attribution.attributed.length,
        unattributableLocations: outcome.result.attribution.gaps.length,
        weeks: outcome.result.weeks.length,
        adherencePeriods: outcome.result.adherence.length,
      });

      // An unmapped project is a finding, not a failure: the command exits
      // clean so that acting on it is a decision rather than a broken pipeline.
      return EXIT_OK;
    }

    if (mode === 'create') {
      // The same advisory lock as a reconciler pass, and for a real reason
      // rather than tidiness: this pass creates the projects and sections a
      // reconciler pass then places anchors into. The two running together
      // would have the reconciler decide a location from a project that is
      // being made underneath it.
      const outcome = await withAdvisoryLock(database.client, RECONCILER_LOCK_ID, async () => {
        logger.info('converge started', {
          mode: convergeMode,
          writeEnabled: config.sync.writeEnabled,
        });
        const bindings = await readBindings(database.client);
        return converge({
          mode: convergeMode as 'plan' | 'apply',
          store: createCreationStore(database.client),
          writer: creationWriter(transport, connectorMetrics, auditFor('creation')),
          documents: documentCreationWriter(
            bindings,
            transport,
            connectorMetrics,
            auditFor('creation'),
          ),
          readPageStores: pageStoreReader(bindings, transport, connectorMetrics),
          writeEnabled: config.sync.writeEnabled,
          maxPerPass: DEFAULT_MAX_PER_PASS,
          now: () => new Date(),
        });
      });

      if (!outcome.acquired) {
        logger.info('another pass holds the lock; skipping rather than queueing');
        return EXIT_LOCKED;
      }
      /* c8 ignore next -- the lock was acquired, so a result exists */
      if (outcome.result === undefined) return EXIT_FAILED;

      // Instance data — section names and capture content. Printed to a
      // terminal, never pasted into the repository.
      process.stdout.write(`${outcome.result.report}\n`);

      logger.info('converge complete', {
        created: outcome.result.created,
        failed: outcome.result.failed,
        blocked: outcome.result.plan.blocked,
      });

      if (outcome.result.stopped !== undefined) {
        logger.warn('converge stopped', { reason: outcome.result.stopped });
      }

      if (outcome.result.refused !== undefined) {
        // The write freeze is the configured, expected state of a fresh
        // deployment, so it exits clean. Same judgement as a reconciler pass
        // refused for the same reason.
        logger.info('converge refused', { reason: outcome.result.refused });
        return EXIT_OK;
      }

      // A blocked intent is a finding, not a failure of the command. A
      // *failed* one is: something was attempted against a real workspace and
      // did not work, and a green pipeline would hide it.
      return outcome.result.failed > 0 ? EXIT_FAILED : EXIT_OK;
    }

    const startedAt = Date.now();
    const outcome = await withAdvisoryLock(database.client, RECONCILER_LOCK_ID, async () => {
      logger.info('pass started', { mode, writeEnabled: config.sync.writeEnabled });

      /*
       * Objectives follow their window (ADR-0037), before anything reads them:
       * a draft whose period started is active, an active one whose period
       * has not is a draft, and one nobody judged by the end of its review
       * window is missed. It runs first so the key results the reconciler
       * plans below belong to objectives in the status their window gives
       * them. prisme's own table only — it runs under the freeze — and `plan`
       * counts without writing. A failure does not fail the pass: the next
       * one converges.
       */
      /*
       * The document's own success figure (ADR-0042): read from the objectives
       * store's chosen column and stored under `apply`, for the Objectives
       * screen to show beside the status. It decides nothing: the windows
       * (ADR-0037) run as before, and a failure leaves the last stored figure.
       */
      try {
        const success = await readObjectiveSuccess({
          mode,
          store: createObjectiveSuccessStore(database.client),
          docClient: createDocToolClient({
            token: config.doctoolApiToken as string,
            baseUrl: config.doctoolBaseUrl,
            bindings: await readBindings(database.client),
            transport,
            metrics: connectorMetrics,
          }),
          now: () => new Date(),
        });
        if (success.read > 0 || success.written > 0) {
          logger.info('objective success read', { read: success.read, written: success.written });
        }
      } catch (error: unknown) {
        logger.error('objective success could not be read', { error });
      }

      try {
        const windows = await advanceObjectiveWindows({
          store: createObjectiveWindowStore(database.client),
          today: calendarDayIn(config.timezone, new Date()),
          now: new Date(),
          mode,
        });
        const moved = Object.values(windows.counts).reduce((sum, count) => sum + count, 0);
        if (moved > 0 || windows.raced > 0) {
          logger.info('objective windows advanced', { ...windows.counts, raced: windows.raced });
        }
      } catch (error: unknown) {
        logger.error('objective windows could not be advanced', { error });
      }

      /*
       * An objective holds its task (ADR-0038): an initiative whose task carries
       * exactly an open objective's title, in its area, gives that task to the
       * objective and is dropped. After the windows, so an objective a window
       * just opened can be matched, and before the reconciler, which then
       * converges the task as the objective's. prisme's own tables only.
       */
      try {
        const given = await giveObjectivesTheirTasks({
          store: createObjectiveTaskStore(database.client),
          now: new Date(),
          mode,
        });
        if (given.moved > 0 || given.raced > 0) {
          logger.info('objectives given their tasks', { ...given });
        }
      } catch (error: unknown) {
        logger.error('objective tasks could not be given', { error });
      }

      /*
       * Drain the creation ledger first, in this same lock.
       *
       * The order is load-bearing: a project created this pass must have its
       * external id before the reconciler plans the anchors that live in it,
       * or they are placed by the area mapping and the next pass moves them —
       * which a person sees as prisme putting their work in the wrong place
       * and then correcting itself fifteen minutes later.
       *
       * A `plan` converges nothing, because `plan` has no side effects.
       */
      if (mode === 'apply') {
        const bindings = await readBindings(database.client);
        const drained = await converge({
          mode: 'apply',
          store: createCreationStore(database.client),
          writer: creationWriter(transport, connectorMetrics, auditFor('creation')),
          documents: documentCreationWriter(
            bindings,
            transport,
            connectorMetrics,
            auditFor('creation'),
          ),
          readPageStores: pageStoreReader(bindings, transport, connectorMetrics),
          writeEnabled: config.sync.writeEnabled,
          maxPerPass: DEFAULT_MAX_PER_PASS,
          now: () => new Date(),
        });
        if (drained.created > 0 || drained.failed > 0) {
          logger.info('creation ledger drained', {
            created: drained.created,
            failed: drained.failed,
            blocked: drained.plan.blocked,
          });
        }
      }

      const store = createPostgresStore(database.client, { timezone: config.timezone });
      const fullPass = isFullPassDue((await store.loadCursor()).lastFullPassAt, new Date());

      /*
       * The bounded capacity refresh runs **before** the plan on a full pass,
       * not after it.
       *
       * Two reasons, and the second is what makes the drift gauge mean what
       * docs/15-runtime.md §5 says it means. It keeps `capacity_week` current
       * (the reason it existed first), and it **records the trailing window's
       * completions into `completion_history` before the reconciler plans**.
       * A completed task leaves the task tool's active view exactly as a
       * deleted one does, so the plan can only recognise a finished anchor as
       * finished if that history is already current. Run after the plan, it
       * left the pass measuring drift against a history missing the very
       * completions the incremental feed never mentioned — the repair arrived
       * one pass too late, and the gauge sat non-zero until the next full pass.
       *
       * Full passes only, because the window the view reads is four weeks and a
       * pass runs every fifteen minutes: daily is current with days to spare,
       * and it keeps the declared-duration read this can make to about once a
       * day. **It writes prisme's own tables and writes to no API** — it reads
       * the completion history and nothing more — so with the write freeze on,
       * which is the state of every instance until the first outward write is
       * authorised, this still runs. A failure here does **not** fail the pass:
       * a red CronJob over a capacity write would page somebody about the wrong
       * thing, and the plan still runs on whatever history is already stored.
       */
      let completionsCurrent = false;
      if (mode === 'apply' && fullPass) {
        try {
          const refreshed = await refreshCapacity({
            store: createBackfillStore(database.client),
            // The read path, and only it: the refresh records the trailing
            // window's completions into prisme's own history before it
            // re-materialises, so the balance stops depending on somebody
            // re-running the backfill. No writer is reachable from here.
            taskClient: createTaskToolClient({
              token: config.tasktoolApiToken as string,
              baseUrl: config.tasktoolBaseUrl,
              transport,
              metrics: connectorMetrics,
            }),
            docClient: createDocToolClient({
              token: config.doctoolApiToken as string,
              baseUrl: config.doctoolBaseUrl,
              bindings: await readBindings(database.client),
              transport,
              metrics: connectorMetrics,
            }),
            ...(config.doctoolDurationProperty === undefined
              ? {}
              : { durationProperty: config.doctoolDurationProperty }),
            defaultMinutes: config.capacity.defaultTaskMinutes,
            weeks: config.capacity.windowWeeks,
            now: new Date(),
          });
          // A read that failed leaves the history as it was, and says so.
          completionsCurrent = refreshed.fetched !== undefined;
          logger.info('capacity refreshed', {
            ...(refreshed.fetched === undefined ? {} : { fetched: refreshed.fetched }),
            ...(refreshed.fromLogOnly === undefined
              ? {}
              : { fromActivityLogOnly: refreshed.fromLogOnly }),
            ...(refreshed.taskToolUnread === undefined
              ? {}
              : { taskToolUnread: refreshed.taskToolUnread }),
            weeks: refreshed.weeks,
            attributed: refreshed.attributed,
            documentToolRead: refreshed.documentToolRead,
            ...(refreshed.documentToolUnread === undefined
              ? {}
              : { documentToolUnread: refreshed.documentToolUnread }),
          });
        } catch (error: unknown) {
          logger.error('capacity refresh failed', { error });
        }
      }

      const result = await reconcile({
        mode,
        store,
        // The same decision the reconcile function would take from the cursor;
        // passing it keeps the refresh above and the pass in agreement.
        ...(fullPass ? { full: true } : {}),
        completionsCurrent,
        taskClient: createTaskToolClient({
          token: config.tasktoolApiToken as string,
          baseUrl: config.tasktoolBaseUrl,
          transport,
          metrics: connectorMetrics,
        }),
        // The freeze is structural rather than a branch: with the write freeze
        // on, the object `apply` holds cannot reach an API at all. Audited
        // either way (ADR-0031).
        writer: auditTaskToolWriter(
          config.sync.writeEnabled
            ? createTaskToolWriter({
                token: config.tasktoolApiToken as string,
                baseUrl: config.tasktoolBaseUrl,
                transport,
                metrics: connectorMetrics,
              })
            : createFrozenWriter(),
          auditFor('reconciler'),
        ),
        writeEnabled: config.sync.writeEnabled,
        createThreshold: config.sync.createThreshold,
        baseUrl: config.baseUrl,
        runId: currentRunContext()?.runId ?? 'run',
        now: () => new Date(),
      });

      /*
       * The objectives' pages, after the task tool (ADR-0034): each linked
       * page's date column is set to its objective's period. Same lock, same
       * mode — `plan` prints it and writes nothing, `apply` performs it — and
       * every pass rather than the daily one, so a period changed in prisme
       * reaches the page within fifteen minutes.
       *
       * A failure to *read* does not fail the pass: the anchors are done, and
       * a document tool that is down is logged rather than paged. A write that
       * was attempted and failed does fail it, below — something was sent to a
       * real workspace and did not work.
       */
      let objectivePages: ObjectivePagesResult | undefined;
      try {
        const docClient = createDocToolClient({
          token: config.doctoolApiToken as string,
          baseUrl: config.doctoolBaseUrl,
          bindings: await readBindings(database.client),
          transport,
          metrics: connectorMetrics,
        });
        objectivePages = await reconcileObjectivePages({
          mode,
          store: createObjectivePageStore(database.client),
          docClient,
          writer: documentEntryWriter(docClient, auditFor('reconciler')),
          writeEnabled: config.sync.writeEnabled,
          runId: currentRunContext()?.runId ?? 'run',
          now: () => new Date(),
        });
      } catch (error: unknown) {
        logger.error('objective pages could not be read', { error });
      }

      if (mode === 'apply' && result.full) {
        /*
         * The adoption scan, once a day (G9). It ran only when somebody ran
         * `prisme-sync adopt --plan`, so a task labelled in the task tool, or a
         * mapping added on the Settings screen, changed nothing on /adoption
         * until then. Same reasoning as the capacity refresh above: prisme's
         * own tables, no outward write, and a failure here does not fail the
         * pass that has already done its job.
         */
        try {
          const scanned = await scanAdoption();
          logger.info('adoption scan complete', {
            queue: scanned.scan.queue.length,
            certain: scanned.scan.autoLinkable.length,
          });
        } catch (error: unknown) {
          logger.error('adoption scan failed', { error });
        }

        /*
         * The audit of outward writes, pruned to its window (ADR-0031) — once
         * a day, like the two steps above, and for their reasons: prisme's own
         * table, no outward write, so it runs under the freeze too, and a
         * failure here does not fail a pass that has done its job. Records
         * then simply live a day longer than the window says.
         */
        try {
          const pruned = await pruneWriteAudit(database.client, new Date());
          logger.info('write audit pruned', {
            deleted: pruned.deleted,
            retentionDays: pruned.retentionDays,
          });
        } catch (error: unknown) {
          logger.error('write audit prune failed', { error });
        }
      }

      return { result, objectivePages };
    });

    if (!outcome.acquired) {
      logger.info('another pass holds the lock; skipping rather than queueing');
      return EXIT_LOCKED;
    }

    /* c8 ignore next -- the lock was acquired, so a result exists */
    if (outcome.result === undefined) return EXIT_FAILED;
    const { result, objectivePages } = outcome.result;

    // The plan is a user interface and goes to stdout as written. It carries
    // real titles at runtime; it must never be pasted into this repository.

    process.stdout.write(`${result.report}\n`);
    if (objectivePages !== undefined) process.stdout.write(`\n${objectivePages.report}\n`);

    for (const [tag, count] of Object.entries(result.plan.counts)) {
      if (count > 0) metrics.syncActions.inc({ type: tag }, count);
    }
    metrics.syncConflicts.inc(result.applied?.conflicts ?? 0);
    metrics.syncDriftObjects.set(result.drift);
    // The full-pass reading, and only on a full pass: an incremental one must
    // leave it where it is, which is the property the alert depends on. These
    // in-process gauges are still never scraped in a deployment — the API
    // republishes both from `sync_run_state` — but the hand-run path sets them,
    // and setting one and not the other is the asymmetry that misleads a reader.
    if (result.full) metrics.syncDriftFullObjects.set(result.drift);

    const durationSeconds = (Date.now() - startedAt) / 1000;
    metrics.syncDuration.observe(durationSeconds);

    const failures = result.applied?.failures ?? [];
    for (const failure of failures) {
      logger.error('action failed', { reason: failure.reason, tag: failure.action.tag });
    }

    // Counts and reasons only: the report above is where titles go.
    const pageFailures = objectivePages?.failures ?? [];
    for (const failure of pageFailures) {
      logger.error('objective page write failed', { reason: failure.reason });
    }
    if (objectivePages !== undefined) {
      metrics.syncConflicts.inc(objectivePages.conflicts);
      logger.info('objective pages reconciled', {
        ...(objectivePages.skipped === undefined ? {} : { skipped: objectivePages.skipped }),
        ...(objectivePages.plan === undefined ? {} : { counts: objectivePages.plan.counts }),
        applied: objectivePages.applied,
        conflicts: objectivePages.conflicts,
        ...(objectivePages.refused === undefined ? {} : { refused: objectivePages.refused }),
      });
      if (objectivePages.stopped !== undefined) {
        logger.fatal('objective pages stopped', { reason: objectivePages.stopped });
        return EXIT_FAILED;
      }
    }

    if (result.applied?.stopped !== undefined) {
      logger.fatal('pass stopped', { reason: result.applied.stopped });
      return EXIT_FAILED;
    }

    if (result.applied?.refused !== undefined) {
      logger.warn('plan refused', { reason: result.applied.refused });
      // The write freeze is the configured, expected state of a fresh
      // deployment; a plan over the create threshold is a surprise.
      return config.sync.writeEnabled ? EXIT_FAILED : EXIT_OK;
    }

    metrics.syncLastSuccessTimestamp.set(Date.now() / 1000);
    logger.info('pass complete', {
      mode,
      durationSeconds,
      full: result.full,
      counts: result.plan.counts,
      applied: result.applied?.applied ?? 0,
      drift: result.drift,
    });

    return failures.length > 0 || pageFailures.length > 0 ? EXIT_FAILED : EXIT_OK;
  } finally {
    await database.close();
  }
}

withNewRun('cron', () => main())
  .then((code) => {
    process.exit(code);
  })
  .catch((error: unknown) => {
    logger.fatal('pass failed', { error });
    process.exit(EXIT_FAILED);
  });
