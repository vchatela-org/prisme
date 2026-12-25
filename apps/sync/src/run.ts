import type { TaskToolClient } from '@prisme/connectors';
import type { TaskToolWriter } from '@prisme/connectors/write';
import { apply, type ApplyResult } from './apply/apply.js';
import type { ReconcilerStore } from './apply/ports.js';
import { formatPlan } from './reconcile/format.js';
import { DEFAULT_ANCHOR_LABEL, DEFAULT_STATUS_REQUEST_PREFIX } from './reconcile/labels.js';
import { plan } from './reconcile/plan.js';
import {
  changesOf,
  type Action,
  type DesiredState,
  type Plan,
  type PlannerConfig,
} from './reconcile/types.js';

/**
 * One reconciler pass, end to end: read, plan, optionally apply, report.
 *
 * **Two entrypoints, one library** (docs/16-sync.md §7). The CronJob binary and
 * the API's `POST /sync` both call this function behind the same advisory lock,
 * so the scheduled run and the force-sync button are provably the same code
 * path rather than two implementations that drift.
 *
 * ### Why every pass reads the whole task tool
 *
 * docs/16-sync.md §2 describes an incremental read between daily full passes.
 * The planner is level-triggered (ADR-0009): it decides by comparing **full**
 * desired state against **full** observed state, and a partial observation is
 * not a smaller version of that — it is a different question. An anchor absent
 * from an incremental response has not changed; an anchor absent from a full
 * response has been deleted, and the two demand opposite responses.
 *
 * So the observed state is always a full fetch. It costs one request against a
 * personal-sized workspace, where the spec's concern — quota — does not bite at
 * a fifteen-minute cadence. The incremental read keeps its job, and it is the
 * one the spec cares most about: it is how **drift** is measured. Any object
 * the full view finds changed that the incremental stream never mentioned is an
 * object the incremental path would have missed, and that count is
 * `prisme_sync_drift_objects`. A `plan` makes no incremental call at all,
 * because advancing a cursor is a side effect and `plan` has none.
 */

export interface ReconcileOptions {
  readonly mode: 'plan' | 'apply';
  /** Force a full pass. The daily one is decided from the cursor. */
  readonly full?: boolean | undefined;
  /**
   * The caller brought `completion_history` up to date just before this pass.
   * Only then does "no completion recorded" mean a subtask was deleted; a pass
   * that did not refresh it keeps counting the subtask until one does.
   */
  readonly completionsCurrent?: boolean | undefined;
  readonly store: ReconcilerStore;
  readonly taskClient: TaskToolClient;
  readonly writer: TaskToolWriter;
  readonly writeEnabled: boolean;
  readonly createThreshold: number;
  readonly baseUrl: string;
  readonly runId: string;
  readonly now: () => Date;
  readonly anchorLabel?: string | undefined;
  readonly statusRequestPrefix?: string | undefined;
}

export interface ReconcileResult {
  readonly plan: Plan;
  /** The plan, rendered. **Contains instance data**; print it, never commit it. */
  readonly report: string;
  readonly applied?: ApplyResult | undefined;
  /** Objects the full view found changed that the incremental stream missed. */
  readonly drift: number;
  readonly full: boolean;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function isFullPassDue(lastFullPassAt: Date | undefined, now: Date): boolean {
  if (lastFullPassAt === undefined) return true;
  return now.getTime() - lastFullPassAt.getTime() >= DAY_MS;
}

/** Every external task id prisme's desired state points at or counts, whatever entity holds it. */
function referencedTaskIds(desired: DesiredState): Set<string> {
  const ids = new Set<string>();
  for (const anchor of desired.anchors) {
    if (anchor.externalAnchorId !== undefined) ids.add(anchor.externalAnchorId);
    if (anchor.pendingExternalId !== undefined) ids.add(anchor.pendingExternalId);
  }
  for (const keyResult of desired.keyResultAnchors ?? []) {
    if (keyResult.externalAnchorId !== undefined) ids.add(keyResult.externalAnchorId);
    if (keyResult.pendingExternalId !== undefined) ids.add(keyResult.pendingExternalId);
    if (keyResult.objectiveTaskId !== undefined) ids.add(keyResult.objectiveTaskId);
  }
  for (const objectiveTask of desired.objectiveTasks ?? []) ids.add(objectiveTask.externalTaskId);
  // The subtasks progress is counted from: a finished one leaves the active
  // view too, and only its completion says it was done rather than deleted.
  for (const anchor of desired.anchors) {
    for (const subtask of anchor.mirroredSubtasks ?? []) ids.add(subtask.externalId);
  }
  return ids;
}

/**
 * The referenced tasks the full view no longer returns, resolved against the
 * one fact that decides what to do with them: were they completed?
 *
 * A task tool's full sync returns the **active** view, so a task that has been
 * completed leaves it exactly as a deleted one would. The planner cannot tell
 * the two apart from the snapshot alone, and answering "deleted" for a finished
 * task is how a completed anchor came to be reviewed as "not returned by the
 * tool" on every pass, pinning the drift gauge at a non-zero value forever.
 *
 * prisme already records completion history for the capacity view, so the fact
 * is read there rather than fetched again. Only absent ids are looked up: a
 * task still in the active view is handled by the ordinary paths, completed or
 * not. The result is a *re-observation* of exactly the objects drift would
 * otherwise count, which is the repair: the next plan turns each of them into
 * its real action instead of a permanent review.
 */
async function completedOfAbsent(
  desired: DesiredState,
  tasks: readonly { readonly externalId: string }[],
  store: ReconcilerStore,
): Promise<ReadonlyMap<string, Date>> {
  const present = new Set(tasks.map((task) => task.externalId));
  const absent = [...referencedTaskIds(desired)].filter((id) => !present.has(id));
  if (absent.length === 0) return new Map<string, Date>();
  return store.loadCompletedTasks(absent);
}

/**
 * A roll-up line names the anchor, and it is a **subtask** that changed. When
 * the incremental read mentioned one, or the completion history holds it, the
 * incremental path missed nothing and the anchor is not drift.
 */
function isExplainedRollup(action: Action, changed: ReadonlySet<string>): boolean {
  return action.operations.some(
    (operation) =>
      operation.type === 'record_rollup' &&
      (operation.finished.length > 0 ||
        operation.subtree.some((task) => changed.has(task.externalId))),
  );
}

export async function reconcile(options: ReconcileOptions): Promise<ReconcileResult> {
  const startedAt = options.now();
  const [desired, lastApplied, cursor] = await Promise.all([
    options.store.loadDesired(),
    options.store.loadLastApplied(),
    options.store.loadCursor(),
  ]);

  const full = options.full === true || isFullPassDue(cursor.lastFullPassAt, startedAt);

  // The incremental read is a measurement, not the source of truth, and it
  // moves a cursor — so it happens only where side effects are allowed.
  const taskChanges =
    options.mode === 'apply'
      ? (await options.taskClient.syncIncremental(cursor.taskToolToken)).changes.filter(
          (change) => change.kind === 'task',
        )
      : undefined;
  const changed =
    taskChanges === undefined
      ? undefined
      : new Set(taskChanges.map((change) => change.task.externalId));

  const snapshot = await options.taskClient.fetchAll();

  const plannerConfig: PlannerConfig = {
    anchorLabel: options.anchorLabel ?? DEFAULT_ANCHOR_LABEL,
    statusRequestPrefix: options.statusRequestPrefix ?? DEFAULT_STATUS_REQUEST_PREFIX,
    baseUrl: options.baseUrl,
  };

  // Re-observe the referenced tasks the full view no longer returns, against
  // prisme's own completion history. This is what stops a completed task being
  // read as a vanished one on every pass, and what lets the drift gauge fall
  // back to zero once the completion is known.
  const completedTasks = new Map(await completedOfAbsent(desired, snapshot.tasks, options.store));
  // What the incremental read just reported is known now, hours before the
  // daily refresh brings the history up to date.
  const deletedTaskIds = new Set<string>();
  for (const change of taskChanges ?? []) {
    if (change.deleted) deletedTaskIds.add(change.task.externalId);
    else if (change.task.completed) {
      completedTasks.set(change.task.externalId, change.task.completedAt ?? startedAt);
    }
  }

  const result = plan(
    desired,
    {
      tasks: snapshot.tasks,
      completedTasks,
      completionsCurrent: options.completionsCurrent === true,
      deletedTaskIds,
    },
    lastApplied,
    plannerConfig,
  );

  const drift =
    changed === undefined
      ? 0
      : new Set(
          changesOf(result)
            .filter((action) => !isExplainedRollup(action, changed))
            .map((action) => action.externalId)
            .filter((id): id is string => id !== undefined && !changed.has(id)),
        ).size;

  const source = [
    `task tool       ${full ? 'full pass' : 'incremental'}   objects=${String(snapshot.tasks.length)}` +
      (changed === undefined ? '' : `   changed=${String(changed.size)}   drift=${String(drift)}`),
  ];

  if (options.mode === 'plan') {
    return {
      plan: result,
      report: formatPlan(result, {
        source,
        writeEnabled: options.writeEnabled,
        createThreshold: options.createThreshold,
        mode: 'plan',
      }),
      drift,
      full,
    };
  }

  const applied = await apply(result, {
    writer: options.writer,
    store: options.store,
    now: options.now,
    runId: options.runId,
    writeEnabled: options.writeEnabled,
    createThreshold: options.createThreshold,
  });

  // The cursor advances only on a pass that was allowed to write, and only
  // after the writes it covers were attempted. A token advanced past changes
  // nothing acted on is how an edit disappears silently (ADR-0018).
  if (applied.refused === undefined) {
    await options.store.saveCursor({
      ...cursor,
      taskToolToken: snapshot.token,
      ...(full ? { lastFullPassAt: startedAt } : {}),
    });
  }

  /*
   * Record the outcome where something scrapeable can find it.
   *
   * This lives in the library rather than in either entrypoint on purpose. The
   * CronJob pod is never scraped — no Service, seconds of life — so the two
   * metrics docs/15-runtime.md §5 specifies were invisible in production, and
   * the API republishes them from this row. Putting the write in `main.ts`
   * beside the in-process gauges would have left the force-sync path recording
   * nothing, which is precisely the "two implementations that drift" this
   * module exists to prevent.
   *
   * A `plan` never reaches this line: recording is a side effect and `plan` has
   * none. A refused pass does, because the drift it measured is still a real
   * measurement — `succeeded` is what tells the two apart.
   */
  await options.store.recordPassOutcome({
    at: options.now(),
    succeeded: applied.refused === undefined && applied.stopped === undefined,
    drift,
    full,
    refusal: applied.refusal,
  });

  return {
    plan: result,
    report: formatPlan(result, {
      source,
      writeEnabled: options.writeEnabled,
      createThreshold: options.createThreshold,
      mode: 'apply',
    }),
    applied,
    drift,
    full,
  };
}
