import type { InitiativeId } from '@prisme/domain';
import type {
  BindRefInput,
  CaptureInput,
  PassOutcome,
  ReconcilerStore,
  SyncCursor,
  SyncEvent,
} from '../apply/ports.js';
import type {
  ConflictRecord,
  DesiredState,
  LastAppliedIndex,
  LastAppliedWrite,
  Rollup,
} from '../reconcile/types.js';

/**
 * An in-memory {@link ReconcilerStore}.
 *
 * Every test of the apply path runs against this rather than a database: the
 * assertions that matter are about *what was recorded and in what order*, and
 * none of them are made more true by a running PostgreSQL.
 */

export interface RecordingStore extends ReconcilerStore {
  readonly binds: readonly BindRefInput[];
  /** Key results bound to a task (S15), in order. */
  readonly keyResultBinds: readonly { readonly keyResultId: string; readonly externalId: string }[];
  readonly captures: readonly CaptureInput[];
  readonly statuses: readonly { readonly initiativeId: InitiativeId; readonly to: string }[];
  readonly deadlines: readonly { readonly initiativeId: InitiativeId; readonly deadline: string }[];
  readonly rollups: readonly { readonly initiativeId: InitiativeId; readonly rollup: Rollup }[];
  readonly lastAppliedWrites: readonly LastAppliedWrite[];
  readonly conflicts: readonly ConflictRecord[];
  readonly events: readonly SyncEvent[];
  readonly cursors: readonly SyncCursor[];
  readonly outcomes: readonly PassOutcome[];
}

export function createRecordingStore(
  desired: DesiredState = { anchors: [], areaByLocation: new Map(), boundElsewhere: new Set() },
  lastApplied: LastAppliedIndex = new Map(),
  cursor: SyncCursor = {},
  /** External ids prisme has recorded as completed, and when last, as `completion_history` would answer. */
  completedTasks: ReadonlyMap<string, Date> = new Map(),
): RecordingStore {
  const binds: BindRefInput[] = [];
  const keyResultBinds: { keyResultId: string; externalId: string }[] = [];
  const captures: CaptureInput[] = [];
  const statuses: { initiativeId: InitiativeId; to: string }[] = [];
  const deadlines: { initiativeId: InitiativeId; deadline: string }[] = [];
  const rollups: { initiativeId: InitiativeId; rollup: Rollup }[] = [];
  const lastAppliedWrites: LastAppliedWrite[] = [];
  const conflicts: ConflictRecord[] = [];
  const events: SyncEvent[] = [];
  const cursors: SyncCursor[] = [];
  const outcomes: PassOutcome[] = [];

  return {
    binds,
    keyResultBinds,
    captures,
    statuses,
    deadlines,
    rollups,
    lastAppliedWrites,
    conflicts,
    events,
    cursors,
    outcomes,

    loadDesired: () => Promise.resolve(desired),
    loadLastApplied: () => Promise.resolve(lastApplied),
    loadCursor: () => Promise.resolve(cursor),
    saveCursor: (cursor) => {
      cursors.push(cursor);
      return Promise.resolve();
    },
    loadCompletedTasks: (externalIds) =>
      Promise.resolve(new Map([...completedTasks].filter(([id]) => externalIds.includes(id)))),
    bindExternalRef: (input) => {
      binds.push(input);
      return Promise.resolve();
    },
    bindKeyResultRef: (input) => {
      keyResultBinds.push({ keyResultId: input.keyResultId, externalId: input.externalId });
      return Promise.resolve();
    },
    captureInitiative: (input) => {
      captures.push(input);
      return Promise.resolve(`init-captured-${String(captures.length)}`);
    },
    adoptDeadline: (input) => {
      deadlines.push({ initiativeId: input.initiativeId, deadline: input.deadline });
      return Promise.resolve();
    },
    setStatus: (input) => {
      statuses.push({ initiativeId: input.initiativeId, to: input.to });
      return Promise.resolve();
    },
    recordRollup: (input) => {
      rollups.push({ initiativeId: input.initiativeId, rollup: input.rollup });
      return Promise.resolve();
    },
    recordLastApplied: (writes) => {
      lastAppliedWrites.push(...writes);
      return Promise.resolve();
    },
    recordConflict: (conflict) => {
      conflicts.push(conflict);
      return Promise.resolve();
    },
    recordEvent: (event) => {
      events.push(event);
      return Promise.resolve();
    },
    recordPassOutcome: (outcome) => {
      outcomes.push(outcome);
      return Promise.resolve();
    },
  };
}
