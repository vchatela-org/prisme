import type postgres from 'postgres';
import type { RoleKey } from '@prisme/connectors';
import type { Origin } from '@prisme/domain';
import { locationKey } from '../reconcile/types.js';
import { indexAreaPages } from './area-relation.js';
import type { AuditableEntity } from './coverage.js';
import type { AdoptionStore, TakeawaySeen } from './ports.js';
import {
  externalKey,
  type Candidate,
  type DecidedSet,
  type ExternalKind,
  type MatchTarget,
} from './types.js';

/**
 * The {@link AdoptionStore} backed by PostgreSQL.
 *
 * Same two rules as `state/postgres.ts`, for the same reasons:
 *
 *   - **Every statement is a tagged template**, which postgres.js turns into a
 *     parameterised query. No value is concatenated into SQL, ever
 *     (docs/14-threat-model.md §5) — and everything this file handles is
 *     third-party text from two external tools.
 *   - **Timestamps cross the boundary as text.** Drizzle replaces the shared
 *     client's `timestamptz` serializer with the identity function, so a
 *     tagged-template query on the same client must hand the driver a string.
 *     W04 found this by running it; the comment is here so the next person does
 *     not find it the same way.
 *
 * One thing this file deliberately cannot do: **decide anything**. There is no
 * insert into `entity_link`, none into `entity_external_ref`, and none into
 * `adoption_ignore`. The scan proposes and mirrors; a human decides, through
 * the API.
 */

function stamp(at: Date): string {
  return at.toISOString();
}

interface TargetRow {
  readonly prisme_id: string;
  readonly kind: string;
  readonly title: string;
  readonly area_key: string | null;
  readonly closed: boolean;
  /** Rituals only: null on every other kind, which leaves `accepts` absent. */
  readonly accepts_page?: boolean | null | undefined;
  readonly accepts_task?: boolean | null | undefined;
}

interface AuditRow {
  readonly prisme_id: string;
  readonly kind: string;
  readonly origin: string;
  readonly bound: boolean;
}

function toTarget(row: TargetRow): MatchTarget {
  const accepts = acceptedKinds(row);
  return {
    prismeId: row.prisme_id,
    kind: row.kind as MatchTarget['kind'],
    title: row.title,
    ...(row.area_key === null ? {} : { areaKey: row.area_key }),
    closed: row.closed,
    ...(accepts === undefined ? {} : { accepts }),
  };
}

/** The external kinds a ritual still takes; undefined for every other kind. */
function acceptedKinds(row: TargetRow): readonly ExternalKind[] | undefined {
  if (row.accepts_page == null && row.accepts_task == null) return undefined;
  const kinds: ExternalKind[] = [];
  if (row.accepts_page === true) kinds.push('page');
  if (row.accepts_task === true) kinds.push('task');
  return kinds;
}

export function createAdoptionStore(client: postgres.Sql): AdoptionStore {
  return {
    /**
     * Unbound entities of every matchable kind, in one union.
     *
     * "Unbound" is the `not exists` against `entity_external_ref`: an entity
     * already bound cannot be the answer to "what is this external object",
     * because guard 1 would refuse the second binding at the database.
     *
     * A `done` or `dropped` entity is still a target — closed matches closed
     * (docs/13-migration.md §3, "both open"). Dropping them would leave every
     * finished piece of work looking like a new candidate forever.
     */
    async loadTargets(): Promise<readonly MatchTarget[]> {
      const rows = await client<TargetRow[]>`
        select i.id::text as prisme_id, 'initiative' as kind, i.title, i.area_key,
               (i.status in ('done', 'dropped')) as closed,
               null::boolean as accepts_page, null::boolean as accepts_task
        from initiative i
        where not exists (
          select 1 from entity_external_ref r where r.prisme_id = i.id::text
        )
        union all
        select p.id::text, 'project', p.name, p.area_key,
               (p.status in ('done', 'dropped')),
               null::boolean, null::boolean
        from project p
        where not exists (
          select 1 from entity_external_ref r where r.prisme_id = p.id::text
        )
        union all
        -- An objective is never bound by the reconciler — nothing outward is
        -- written for one — so "unbound" is its own page link and the ledger:
        -- no page yet, and no adopt or merge naming it.
        select o.id::text, 'objective', o.title, o.area_key,
               (o.status in ('met', 'missed', 'dropped')),
               null::boolean, null::boolean
        from objective o
        where o.external_page_id is null
          and not exists (
            select 1 from entity_link l where l.prisme_id = o.id::text
          )
        union all
        select k.id::text, 'key_result', k.statement, o.area_key,
               (o.status in ('met', 'missed', 'dropped')),
               null::boolean, null::boolean
        from key_result k
        join objective o on o.id = k.objective_id
        -- A key result bound to its task is not a target, and one with a link
        -- in the ledger is about to be (the reconciler binds it, S15).
        where not exists (
          select 1 from entity_external_ref r where r.prisme_id = k.id::text
        )
          and not exists (
            select 1 from entity_link l where l.prisme_id = k.id::text
          )
        union all
        -- A ritual takes its page while it has none, and its recurring task while
        -- it has no task and is not fulfilled by a review (the same rules
        -- decideAdoption applies). One with neither left is not a target.
        select t.id::text, 'ritual', t.name, t.area_key, false,
               (t.external_page_id is null) as accepts_page,
               (not t.fulfilled_by_review and not exists (
                  select 1 from entity_external_ref r
                  where r.prisme_id = t.id::text and r.kind = 'task'
                )) as accepts_task
        from ritual t
        where t.external_page_id is null
           or (not t.fulfilled_by_review and not exists (
                select 1 from entity_external_ref r
                where r.prisme_id = t.id::text and r.kind = 'task'
              ))
        order by prisme_id`;

      return rows.map(toTarget);
    },

    /**
     * Every objective, bound or not — the cross-kind rule's other half. An
     * objective adopted from its page is the one a task kept beside it repeats,
     * so the page link and the ledger, which `loadTargets` filters on, are
     * deliberately not consulted here.
     */
    async loadObjectives(): Promise<readonly MatchTarget[]> {
      const rows = await client<TargetRow[]>`
        select o.id::text as prisme_id, 'objective' as kind, o.title, o.area_key,
               (o.status in ('met', 'missed', 'dropped')) as closed
        from objective o
        order by o.id`;
      return rows.map(toTarget);
    },

    /**
     * What a human has already settled: every link, and every ignore.
     *
     * Both are read in full rather than joined against the candidate set,
     * because the set is computed in memory from a full read of both tools and
     * the comparison is a set membership test. A few thousand keys is nothing;
     * a per-candidate query would be a round trip each.
     */
    async loadDecided(): Promise<DecidedSet> {
      const [links, ignores] = await Promise.all([
        client<{ external_kind: string; external_id: string }[]>`
          select external_kind, external_id from entity_link`,
        client<{ external_kind: string; external_id: string }[]>`
          select external_kind, external_id from adoption_ignore`,
      ]);

      const keyOf = (row: { external_kind: string; external_id: string }): string =>
        externalKey(row.external_kind as 'page' | 'project' | 'section' | 'task', row.external_id);

      return {
        linked: new Set(links.map(keyOf)),
        ignored: new Set(ignores.map(keyOf)),
      };
    },

    /**
     * Every entity that carries provenance, with whether it is bound.
     *
     * Initiatives and projects only — see {@link AuditableEntity}. Nothing
     * creates a key result or a ritual outward, so neither has an `origin`
     * column and neither can satisfy guard 2's predicate.
     */
    async loadAuditable(): Promise<readonly AuditableEntity[]> {
      const rows = await client<AuditRow[]>`
        select i.id::text as prisme_id, 'initiative' as kind, i.origin,
               exists (select 1 from entity_external_ref r where r.prisme_id = i.id::text) as bound
        from initiative i
        union all
        select p.id::text, 'project', p.origin,
               exists (select 1 from entity_external_ref r where r.prisme_id = p.id::text)
        from project p
        order by prisme_id`;

      return rows.map((row) => ({
        prismeId: row.prisme_id,
        kind: row.kind as AuditableEntity['kind'],
        origin: row.origin as Origin,
        bound: row.bound,
      }));
    },

    async loadAreaMap() {
      const [mappings, areas, signals] = await Promise.all([
        client<
          { area_key: string; external_project_id: string; external_section_id: string | null }[]
        >`
          select area_key, external_project_id, external_section_id from area_mapping`,
        client<{ key: string; kind: string; external_page_id: string | null }[]>`
          select key, kind, external_page_id from area`,
        client<{ label: string; area_key: string }[]>`
          select label, area_key from signals_label_setting where id = 'singleton'`,
      ]);

      const areaByLocation = new Map<string, string>();
      for (const row of mappings) {
        areaByLocation.set(
          locationKey(row.external_project_id, row.external_section_id ?? undefined),
          row.area_key,
        );
      }

      const laneByArea = new Map<string, 'area' | 'run' | 'signals'>();
      for (const row of areas) laneByArea.set(row.key, row.kind as 'area' | 'run' | 'signals');

      // Inactive areas included: an area is retired, not deleted, and work
      // that still points at its page belongs to it until somebody says not.
      const areaByPage = indexAreaPages(
        areas.map((row) => ({ key: row.key, externalPageId: row.external_page_id })),
      );

      // No row: the label places nothing, and the location decides (ADR-0041).
      const chosen = signals[0];
      return {
        areaByLocation,
        laneByArea,
        areaByPage,
        ...(chosen === undefined
          ? {}
          : { signalsLabel: { label: chosen.label, areaKey: chosen.area_key } }),
      };
    },

    async loadDateProperties() {
      const rows = await client<{ role: string; date_property: string }[]>`
        select role, date_property from role_binding where date_property is not null`;
      return new Map(rows.map((row) => [row.role, row.date_property]));
    },

    async loadAreaProperties() {
      const rows = await client<{ role: string; area_property: string }[]>`
        select role, area_property from role_binding where area_property is not null`;
      return new Map(rows.map((row) => [row.role, row.area_property]));
    },

    /**
     * Replace the mirror, in one transaction.
     *
     * Delete-then-insert rather than upsert-and-prune: the mirror *is* the last
     * scan, and a row surviving because nothing overwrote it is a candidate for
     * an object that may no longer exist. The whole statement commits or none
     * of it does, so a failed scan leaves the previous answer intact rather
     * than half of a new one.
     */
    async replaceCandidates(
      candidates: readonly Candidate[],
      scannedAt: Date,
      unreadRoles: readonly RoleKey[],
    ): Promise<void> {
      const at = stamp(scannedAt);
      await client.begin(async (tx) => {
        // The rows of a store that did not answer are the only ones this scan
        // cannot speak for, so they stay. Task and project rows have no role and
        // are always re-read, so they always go.
        if (unreadRoles.length === 0) {
          await tx`delete from adoption_candidate`;
        } else {
          const roles = [...unreadRoles];
          await tx`
            delete from adoption_candidate
            where source_role is null or not (source_role = any(${roles}::text[]))`;
          // A kept row that the scan also found again is replaced by the
          // incoming one, not inserted beside it: the key is (kind, id).
          if (candidates.length > 0) {
            const kinds = candidates.map((candidate) => candidate.object.kind);
            const ids = candidates.map((candidate) => candidate.object.externalId);
            await tx`
              delete from adoption_candidate c
              using unnest(${kinds}::text[], ${ids}::text[]) as incoming(kind, id)
              where c.external_kind = incoming.kind and c.external_id = incoming.id`;
          }
        }
        if (candidates.length === 0) return;

        const rows = candidates.map((candidate) => ({
          external_kind: candidate.object.kind,
          external_id: candidate.object.externalId,
          title: candidate.object.title,
          area_key: candidate.object.areaKey ?? null,
          proposed_kind: candidate.classification.kind,
          reason: candidate.classification.reason,
          match_rule: candidate.proposal?.rule ?? null,
          confidence: candidate.proposal?.confidence ?? null,
          proposed_id: candidate.proposal?.prismeId ?? null,
          similarity: candidate.proposal?.similarity ?? null,
          scanned_at: at,
          // Only a page has a store; the table refuses a role on anything else.
          source_role: candidate.object.kind === 'page' ? (candidate.object.role ?? null) : null,
          starts_on: candidate.object.startsOn ?? null,
          ends_on: candidate.object.endsOn ?? null,
        }));

        await tx`insert into adoption_candidate ${tx(rows)}`;
      });
    },

    async mirrorTakeaways(takeaways: readonly TakeawaySeen[], observedAt: Date): Promise<void> {
      const at = stamp(observedAt);
      const seen = takeaways.map((takeaway) => takeaway.externalPageId);
      await client.begin(async (tx) => {
        // Gone from the store, and never promoted: nothing of prisme's hangs
        // off it, so the mirror forgets it. A promoted one keeps its row —
        // the link to the initiative is prisme's.
        await tx`
          delete from takeaway
          where promoted_to is null
            and not (external_page_id = any(${seen}::text[]))`;

        for (const takeaway of takeaways) {
          // The area is the document tool's (ADR-0033), so it is written as
          // read — cleared too, when the relation no longer names one.
          const areaKey = takeaway.areaKey ?? null;
          const updated = await tx`
            update takeaway set kind = ${takeaway.kind}, area_key = ${areaKey}
            where external_page_id = ${takeaway.externalPageId}
            returning id`;
          if (updated.length > 0) continue;
          await tx`
            insert into takeaway (kind, external_page_id, area_key, observed_at)
            values (${takeaway.kind}, ${takeaway.externalPageId}, ${areaKey},
                    ${at}::timestamptz)`;
        }
      });
    },
  };
}
