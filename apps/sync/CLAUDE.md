# apps/sync

**The reconciler. The only code that can corrupt real data.**

Owned by [W04](../../docs/40-workstreams/W04-reconciler.md),
[W12](../../docs/40-workstreams/W12-adoption.md), and
[W13](../../docs/40-workstreams/W13-backfill.md).
Specs: [`16-sync.md`](../../docs/16-sync.md) · [`13-migration.md`](../../docs/13-migration.md).

## Non-negotiables

1. **The planner is pure**: `plan(desired, observed, lastApplied) → Action[]`. All I/O lives in thin
   adapters either side. The temptation to "just fetch one more thing" mid-plan is what makes
   reconcilers untestable, and this one must be exhaustively testable.
2. **`plan` before `apply`, always.** `plan` has no side effects. `apply` re-plans immediately
   before executing; a stale plan is never applied.
3. **An adopted entity can never produce a `create`.** Not "should not" — *cannot*, by the provenance
   check ([ADR-0010](../../docs/20-decisions/0010-adopt-never-creates.md)). The adversarial test is
   the executable form of that guarantee; if someone deletes the check as redundant, that test must
   fail loudly.
4. **Level-triggered, never event-driven.** Compare full desired state against actual state. Never
   write a handler that assumes it saw every event
   ([ADR-0009](../../docs/20-decisions/0009-level-triggered-reconciliation.md)).
5. **Prefer refusing over guessing.** Everything this code does to real data is irreversible from
   the user's point of view.
6. **prisme writes `deadline`, never `due`.**

## `plan` output is a user interface

A human reads it before the first `apply`, and before every risky one afterwards. Align it, group
it, summarise it. If it is hard to read, it will not be read — and then the gate is decorative.

**Never paste real plan output into this repository**, including into a journal entry. Redact.

## Shape

```
sync/
  reconcile/   PURE — the planner, the ownership rules, the plan's rendering    (W04)
  apply/       the executor, and the store port it writes through               (W04)
  state/       the one implementation of that port, in SQL                      (W04)
  run.ts       one pass: read, plan, optionally apply, report
  main.ts      the CLI: `prisme-sync plan` · `prisme-sync apply`
  index.ts     `@prisme/sync` — what the API's POST /sync imports
  bindings.ts  reads the role bindings the API stores (Settings → Notion)
  capacity-refresh.ts
               the trailing-window refresh the full pass runs: `materialise`, bounded
  audit/       the write audit's sink, its retention prune, and the entity context
               a call is recorded against (ADR-0031)
  objective-pages/
               the document-tool half of the pass: each linked objective page's date
               column set to its period — a pure planner (`plan.ts`, under the same
               lint rule as `reconcile/`), its runner and its store (ADR-0034)
```

**Every writer this app hands a pass is audited** — wrapped with `audit*Writer` from
`@prisme/connectors/write` where it is constructed, frozen ones included. A new writer, or a new
place that builds one, wraps it too; nothing records a call by hand. A pass that knows which entity
it is writing for says so with `withWriteSubject` around the call.

One step of the pass lives in `main.ts` rather than `run.ts`: on a full pass, **before** the plan,
it refreshes `capacity_week` over the trailing window and records that window's completions, beside
the creation-ledger drain that already runs there. Both are **prisme's own writes**, which is why
neither belongs inside the planner's pass and why neither is reachable from `POST /sync`. It runs
before the plan because the plan reads `completion_history`: a completed task leaves the task tool's
active view exactly as a deleted one does, and only that history lets the planner tell them apart
instead of reviewing a finished object as missing forever. `materialise` is the backfill's second
phase, exported so both can use one implementation — and it takes its range **explicitly**, because a
`backfill` with a narrow `from` is not bounded: `planResume` answers such a request with the union of
it and the cursor.

Instance configuration — areas, year weights, area mappings, role bindings — is **not** loaded here.
It is entered in the application's Settings screens and written by the API; this app only reads it.
There is no file-based or command-line import path, and one should not be reintroduced.

The split is enforced rather than described: `reconcile/` may not import
`@prisme/db`, `@prisme/connectors`, `@prisme/config` or a Node builtin at all — only their *types* —
and an ESLint rule in `eslint.config.mjs` says so. W12's adoption queue and W13's backfill belong
beside these directories, not inside them.

## Two entrypoints, one library

The CronJob binary and the API's in-process `POST /sync` call the same reconciler behind a
PostgreSQL advisory lock. This is deliberate: the scheduled run and the force-sync button must be
provably the same code path, not two implementations that drift.

## State

All of it in PostgreSQL — sync token, watermark, `last_applied`, conflict ledger. No volume, no
local files ([ADR-0018](../../docs/20-decisions/0018-state-in-postgres.md)). The sync token advancing
and the changes it represents commit in one transaction, so they cannot diverge.

**Backing that database up is not this application's job** — it is a dump CronJob in the deployment
repository ([ADR-0022](../../docs/20-decisions/0022-backups-belong-to-the-deployment-repository.md)).
Write no `pg_dump`, no snapshot-before-apply, no "safety copy" step in `apply`. If an `apply` needs
protecting, the protection is the plan gate and the event log, not a dump this process takes itself.

## Testing

Planner unit tests against JSON fixtures carry the bulk of the coverage — no network, no clock. Plus
the adversarial no-duplicate test, idempotence, the full conflict matrix, and overwrite protection.
