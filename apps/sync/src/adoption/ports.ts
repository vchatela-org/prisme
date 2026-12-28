import type { RoleKey } from '@prisme/connectors';
import type { AreaPageIndex } from './area-relation.js';
import type { AuditableEntity } from './coverage.js';
import type { Candidate, DecidedSet, MatchTarget } from './types.js';
import type { SignalsLabel } from '../signals-label.js';

/**
 * Everything the adoption scan needs from prisme's own database, as interfaces.
 *
 * Same reasoning as `apply/ports.ts`: the scan is decided in pure functions,
 * and stating the database as a port means the pass can be tested end to end
 * against an in-memory implementation, with the one that speaks SQL readable on
 * its own in `store.ts`.
 *
 * Note what is **absent**. There is no `adopt`, no `ignore` and no `link` here.
 * A scan proposes; it does not decide. The decisions arrive through the API,
 * from a human, and the only thing this port writes is the candidate mirror —
 * which is derived data that can be thrown away and rebuilt.
 */

export interface AdoptionStore {
  /**
   * The unbound prisme entities an external object might already be.
   *
   * Unbound only: an entity already carrying an `entity_external_ref` cannot be
   * the answer, because guard 1 would refuse the second binding at the database
   * and proposing it would be proposing a failure.
   */
  loadTargets(): Promise<readonly MatchTarget[]>;

  /**
   * Every objective, **bound or not**, for the cross-kind rule alone: a task
   * titled as an objective is read as a key result of it (`resolveAcrossKinds`).
   * Never a proposal's target — an objective's one external object is its page.
   */
  loadObjectives(): Promise<readonly MatchTarget[]>;

  /** `entity_link` and `adoption_ignore` — what a human has already settled. */
  loadDecided(): Promise<DecidedSet>;

  /** Every entity, with its provenance, for the create audit. */
  loadAuditable(): Promise<readonly AuditableEntity[]>;

  /**
   * `area_mapping`, each area's lane, and each area's own page in the document
   * tool (`area.external_page_id`) — the two vocabularies an external object is
   * folded into an area by: a task-tool location, or a relation to an area's
   * page (ADR-0033).
   */
  loadAreaMap(): Promise<{
    readonly areaByLocation: ReadonlyMap<string, string>;
    readonly laneByArea: ReadonlyMap<string, 'area' | 'run' | 'signals'>;
    readonly areaByPage: AreaPageIndex;
    /** The Signals label chosen on Settings, if one is (ADR-0041). */
    readonly signalsLabel?: SignalsLabel | undefined;
  }>;

  /**
   * Each store's chosen date property, by role (`role_binding.date_property`).
   * Only the stores that have one; the names are instance data.
   */
  loadDateProperties(): Promise<ReadonlyMap<string, string>>;

  /**
   * Each store's chosen area column, by role (`role_binding.area_property`,
   * ADR-0033). Only the stores that have one; the names are instance data.
   */
  loadAreaProperties(): Promise<ReadonlyMap<string, string>>;

  /**
   * Replace the candidate mirror with this scan's result.
   *
   * Wholesale, in one transaction, because it is level-triggered: the queue is
   * what the world looks like *now*, and a merge would leave rows describing
   * objects that no longer exist. A candidate for a deleted task is a question
   * nobody can answer.
   *
   * The one exception is `unreadRoles`: the document stores that were asked and
   * did not answer (an outage, a refused credential). Their rows are kept, since
   * a store that did not answer says nothing about its pages, and the rows of
   * every other store, and every task and project row, are replaced. Empty when
   * every store was read or was never bound.
   */
  replaceCandidates(
    candidates: readonly Candidate[],
    scannedAt: Date,
    unreadRoles: readonly RoleKey[],
  ): Promise<void>;

  /**
   * The takeaway mirror, from a read of the takeaways store (G10).
   *
   * Level-triggered like the candidates: the rows are what the store holds now.
   * A takeaway whose type is readable is inserted or has its kind refreshed; one
   * that has left the store is removed **unless it was promoted**, because the
   * promotion link is prisme's and outlives the page. Called only after a
   * successful read — an unread store says nothing about what it holds.
   */
  mirrorTakeaways(takeaways: readonly TakeawaySeen[], observedAt: Date): Promise<void>;
}

/** A takeaway as the scan saw it. No text: the words stay in the document tool. */
export interface TakeawaySeen {
  readonly externalPageId: string;
  readonly kind: 'action' | 'principle';
  /**
   * The area its store's area column names, if any (ADR-0033). The document
   * tool's, like everything on a takeaway (docs/11-ownership.md §7), so every
   * read refreshes it — and clears it when the relation no longer names one.
   */
  readonly areaKey?: string | undefined;
}
