import type { ExternalTask } from '@prisme/connectors';
import type { AnchorDraft, TaskLocation, TaskPatch } from '@prisme/connectors/write';
import type {
  CalendarDate,
  InitiativeId,
  InitiativeStatus,
  LastApplied,
  Origin,
  TaskPriority,
} from '@prisme/domain';

/**
 * The vocabulary of a reconciler pass.
 *
 * Three inputs, one output, no I/O in between:
 *
 * ```
 * plan(desired, observed, lastApplied, config) → Plan
 * ```
 *
 * **Desired** is what prisme's database says the world should look like.
 * **Observed** is what the task tool says it does look like. **lastApplied** is
 * what prisme last wrote into fields it does not own, and is the only thing
 * that can tell "prisme changed its mind" apart from "someone edited this by
 * hand" (docs/16-sync.md §5).
 *
 * Nothing in this file has a clock, a connection or a random number. That is
 * what makes the difficult half of this application exhaustively testable —
 * every rule in docs/11-ownership.md is decided here, against JSON.
 */

/** Where prisme keeps its side of a value it wrote outward. */
export type LastAppliedIndex = ReadonlyMap<string, LastApplied>;

export function lastAppliedKey(entityKind: string, entityId: string, field: string): string {
  return `${entityKind}:${entityId}:${field}`;
}

/** The roll-up prisme derives from an anchor's subtree (docs/10-model.md §5, *Derived*). */
export interface Rollup {
  /** Completed descendants as a percentage of all descendants, 0–100. No subtasks means 0. */
  readonly progress: number;
  readonly openTaskCount: number;
  readonly lastActivity?: Date | undefined;
}

/**
 * One initiative, as prisme intends it to appear in the task tool.
 *
 * `origin` and `externalAnchorId` are here because guard 2 is decided from
 * them and nothing else: a `create` is emitted only for
 * `origin = 'created_in_prisme' AND externalAnchorId === undefined`
 * (ADR-0010).
 */
export interface DesiredAnchor {
  readonly initiativeId: InitiativeId;
  readonly title: string;
  readonly areaKey: string;
  readonly status: InitiativeStatus;
  readonly origin: Origin;
  readonly deadline?: CalendarDate | undefined;
  /** From the now-set: top 3 `now` → highest, rest → high, `next` → medium, else lowest. */
  readonly priority: TaskPriority;
  /** The anchor's project and section, from the initiative's project or its area mapping. */
  readonly location?: TaskLocation | undefined;
  /**
   * Where {@link location} came from. An area's home is where prisme *creates*
   * an anchor; it is not a claim that every other location of the same area is
   * wrong, so a linked anchor already sitting in one is left there. A project's
   * location is a claim, and is enforced.
   */
  readonly locationSource?: 'project' | 'area' | undefined;
  /** The external task bound to this initiative — `entity_external_ref`. */
  readonly externalAnchorId?: string | undefined;
  /**
   * A link decided in the adoption queue and not yet bound. Produces an `adopt`,
   * which creates nothing (W12 writes these rows; W04 honours them).
   */
  readonly pendingExternalId?: string | undefined;
  /** What prisme currently believes about the subtree, from `task_mirror`. */
  readonly rollup?: Rollup | undefined;
  /** The subtasks {@link rollup} was counted from. Absent is none. */
  readonly mirroredSubtasks?: readonly MirroredSubtask[] | undefined;
}

/** One subtask as `task_mirror` holds it: what prisme last saw, and when. */
export interface MirroredSubtask {
  readonly externalId: string;
  readonly completed: boolean;
  readonly completedAt?: Date | undefined;
  readonly observedAt: Date;
}

/**
 * A key result's anchor, as prisme wants it (ADR-0012, S15).
 *
 * Only for key results of an objective under way — `active`, its period
 * started. prisme owns the statement and the deadline (the period's last day),
 * the key-result label and the backlink; never a priority, because a key
 * result is not ranked, and never a location after creation.
 */
export interface DesiredKeyResultAnchor {
  readonly keyResultId: string;
  readonly objectiveId: string;
  readonly statement: string;
  /**
   * The sub-objective it is grouped under (ADR-0039). A task made for it goes
   * beneath the objective task's subtask that reads as this, when exactly one does.
   */
  readonly subObjective?: string | undefined;
  /**
   * Self-assessed progress, 0–100. A key result at 100 is finished work and
   * gets no task made for it (ADR-0039); an existing one is still adopted.
   */
  readonly progressSelf?: number | undefined;
  readonly areaKey: string;
  readonly deadline: CalendarDate;
  /**
   * The task its objective holds (ADR-0038). A key result's task is made as
   * a subtask of it, after looking for one already there; an objective that
   * holds no task gets none made for its key results.
   */
  readonly objectiveTaskId?: string | undefined;
  /** The task bound to it in `entity_external_ref`. */
  readonly externalAnchorId?: string | undefined;
  /** A link decided and not yet bound — *Link as key result* (S1). */
  readonly pendingExternalId?: string | undefined;
}

/**
 * An objective's own task, as prisme wants it (ADR-0038).
 *
 * Only for an objective under way — `active`, its period started — and only
 * one that holds a task. prisme owns the deadline (the period's last day), the
 * objective label in place of the anchor label, and the backlink; never the
 * title, which is the owner's, nor the priority or the location.
 */
export interface DesiredObjectiveTask {
  readonly objectiveId: string;
  /** For the plan line. **Instance data.** */
  readonly title: string;
  readonly deadline: CalendarDate;
  readonly externalTaskId: string;
}

export interface DesiredState {
  readonly anchors: readonly DesiredAnchor[];
  /** Key results that want an anchor (S15). Absent is none. */
  readonly keyResultAnchors?: readonly DesiredKeyResultAnchor[] | undefined;
  /** Objectives under way that hold a task (ADR-0038). Absent is none. */
  readonly objectiveTasks?: readonly DesiredObjectiveTask[] | undefined;
  /**
   * `area_mapping`, keyed by {@link locationKey}. Many external locations fold
   * into one area; one location belongs to exactly one area.
   */
  readonly areaByLocation: ReadonlyMap<string, string>;
  /**
   * Tasks bound to a prisme entity that is **not** an initiative — a key result
   * converted from one, or a capture — by external id. Taken, in the sense of
   * guard 1: the intent channel never makes one of these an initiative, and a
   * decided link may not bind one to an initiative either.
   */
  readonly boundElsewhere: ReadonlySet<string>;
}

export function locationKey(projectId: string, sectionId?: string): string {
  return `${projectId}/${sectionId ?? ''}`;
}

/**
 * What the task tool reports.
 *
 * Every task prisme fetched: the anchors and their subtrees, at any depth. It
 * is deliberately the raw external view — no prisme identifier appears in it,
 * so the planner cannot accidentally read prisme's intent out of the tool's
 * answer.
 */
export interface ObservedState {
  readonly tasks: readonly ExternalTask[];
  /**
   * External ids the full view no longer returns, but which prisme knows were
   * **completed** in the task tool.
   *
   * A completed task leaves the tool's active view, exactly as a deleted one
   * does, so `tasks` alone cannot tell the two apart — and they demand opposite
   * answers. A completed anchor is work that finished and moves its initiative
   * to `review`; a deleted one must never be recreated. This set is the fact
   * that resolves the ambiguity, read from prisme's own completion history
   * (`completion_history`) rather than guessed, with the instant of the latest
   * completion. Absent means none are known.
   */
  readonly completedTasks?: ReadonlyMap<string, Date> | undefined;
  /**
   * Whether the completion history was brought up to date before this plan,
   * which happens on the daily full pass. Between two of them, a subtask that
   * left the active view without a recorded completion is *not known yet*, not
   * deleted. Absent is `false`.
   */
  readonly completionsCurrent?: boolean | undefined;
  /** Tasks the incremental read reported as deleted. Absent means none are known. */
  readonly deletedTaskIds?: ReadonlySet<string> | undefined;
}

export type ActionTag = 'create' | 'adopt' | 'update' | 'skip' | 'review' | 'conflict';

export const ACTION_TAGS = ['create', 'adopt', 'update', 'skip', 'review', 'conflict'] as const;

/** What a plan line is about, for the plan's second column. */
export type Subject = 'anchor' | 'subtree' | 'initiative' | 'key_result' | 'objective' | 'prisme';

/**
 * One executable step.
 *
 * `apply` knows how to perform each of these and nothing else. Two are
 * conspicuously missing — completing a task and deleting one — because prisme
 * does neither (docs/11-ownership.md §4).
 */
export type Operation =
  | {
      readonly type: 'create_anchor';
      readonly initiativeId: InitiativeId;
      readonly draft: AnchorDraft;
    }
  | {
      readonly type: 'update_task';
      readonly externalId: string;
      readonly patch: TaskPatch;
      readonly initiativeId?: InitiativeId | undefined;
    }
  | {
      readonly type: 'move_task';
      readonly externalId: string;
      readonly location: TaskLocation;
      readonly initiativeId: InitiativeId;
    }
  /** prisme-side only: bind an existing external object to an entity. Creates nothing. */
  | {
      readonly type: 'bind_ref';
      readonly initiativeId: InitiativeId;
      readonly externalId: string;
      /**
       * `own_backlink`: the task prisme made for this initiative and could not
       * record. Absent is a link a person decided in the adoption queue.
       */
      readonly match?: 'own_backlink' | undefined;
    }
  /** A key result's anchor task, made beneath its objective's task (S15, ADR-0038). */
  | {
      readonly type: 'create_key_result_anchor';
      readonly keyResultId: string;
      readonly draft: AnchorDraft;
    }
  /** prisme-side only: bind a task to a key result as its anchor. Creates nothing. */
  | {
      readonly type: 'bind_key_result_ref';
      readonly keyResultId: string;
      readonly externalId: string;
      /**
       * How the task was found. `exact_title` is the reconciler's own match
       * among the objective's subtasks (ADR-0038); absent is a link a person
       * decided in the adoption queue.
       */
      readonly match?: 'exact_title' | undefined;
    }
  /** prisme-side only: the intent channel's "this labelled task is an initiative". */
  | {
      readonly type: 'capture_initiative';
      readonly externalId: string;
      readonly title: string;
      readonly areaKey: string;
      /** The task's own deadline, taken over rather than cleared on the next pass. */
      readonly deadline?: CalendarDate | undefined;
    }
  /**
   * prisme-side only: take over the deadline an adopted task already carries.
   *
   * `deadline` is prisme's field (docs/11-ownership.md §4), and on a task nobody
   * has adopted yet it was set by hand. Adoption links without creating; it
   * must also link without *erasing* — so the value comes into prisme, and the
   * next pass finds nothing to write.
   */
  | {
      readonly type: 'adopt_deadline';
      readonly initiativeId: InitiativeId;
      readonly deadline: CalendarDate;
    }
  | {
      readonly type: 'set_status';
      readonly initiativeId: InitiativeId;
      readonly from: InitiativeStatus;
      readonly to: InitiativeStatus;
    }
  /** prisme-side only: the mirrored subtree, from which progress and activity derive. */
  | {
      readonly type: 'record_rollup';
      readonly initiativeId: InitiativeId;
      /** Carried so the mirror can be counted per area for capacity actuals. */
      readonly areaKey: string;
      readonly rollup: Rollup;
      readonly anchorTask: ExternalTask;
      readonly subtree: readonly ExternalTask[];
      /** Subtasks completed since prisme last saw them open: kept in the mirror, as done. */
      readonly finished: readonly { readonly externalId: string; readonly completedAt: Date }[];
      /** Subtasks that left the active view for a reason not known yet: kept as they are. */
      readonly undecided: readonly string[];
    };

/** Bookkeeping that follows a successful write, decided by the planner. */
export interface LastAppliedWrite {
  readonly entityKind: string;
  readonly entityId: string;
  readonly field: string;
  readonly value: string | null;
}

/** A row for the conflict ledger. `detectedAt` is stamped by `apply`, which has a clock. */
export interface ConflictRecord {
  readonly entityId: string;
  readonly field: string;
  readonly prismeValue: string | null;
  readonly externalValue: string | null;
  readonly resolution: 'prisme_wins' | 'external_wins' | 'unresolved';
}

export interface Action {
  readonly tag: ActionTag;
  readonly subject: Subject;
  readonly initiativeId?: InitiativeId | undefined;
  /** Set on a key result's anchor actions (S15), for the audit and the event log. */
  readonly keyResultId?: string | undefined;
  /** Set on an objective's task actions (ADR-0038), for the same reason. */
  readonly objectiveId?: string | undefined;
  readonly externalId?: string | undefined;
  /**
   * The human label for the line — a title, at runtime. **Instance data.**
   * It is printed to a console and never to this repository (docs/17-privacy.md).
   */
  readonly title: string;
  /** What changes, in prisme's vocabulary: `priority high → highest`. */
  readonly detail: string;
  /** Performed in order. Empty for a `skip` and for anything needing a human. */
  readonly operations: readonly Operation[];
  readonly lastApplied: readonly LastAppliedWrite[];
  readonly conflict?: ConflictRecord | undefined;
  /**
   * The values this action replaces, by field.
   *
   * The event log records before and after for every write, and that is what
   * makes "applied something wrong" recoverable: the log is replayed backwards
   * (docs/13-migration.md §7). A write whose previous value was never recorded
   * is a write that cannot be undone.
   */
  readonly before?: Readonly<Record<string, string | null>> | undefined;
}

export interface Plan {
  readonly actions: readonly Action[];
  readonly counts: Readonly<Record<ActionTag, number>>;
}

/** Everything the planner needs to know that is not state. */
export interface PlannerConfig {
  /** The label that marks an anchor. prisme owns it (docs/11-ownership.md §4). */
  readonly anchorLabel: string;
  /** Prefix of the intent channel's status-request labels: `<prefix><status>`. */
  readonly statusRequestPrefix: string;
  /** `PRISME_BASE_URL`, for the backlink prisme writes into the anchor's first line. */
  readonly baseUrl: string;
  /**
   * The label a key result's anchor wears (S15) — not the anchor label, which
   * the intent channel reads as *make this an initiative*. Defaults to the
   * adoption classifier's key-result label, `prisme:kr`.
   */
  readonly keyResultLabel?: string | undefined;
  /**
   * The label an objective's own task wears (ADR-0038), in place of the anchor
   * label it arrived with. Defaults to `prisme:objective`.
   */
  readonly objectiveLabel?: string | undefined;
}

/** Actions that change something. A plan of pure skips is a converged plan. */
export function changesOf(plan: Plan): readonly Action[] {
  return plan.actions.filter((action) => action.tag !== 'skip');
}
