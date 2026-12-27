import type postgres from 'postgres';
import {
  ADOPTABLE_KINDS,
  adoptedObjectiveStatus,
  adoptRefusal,
  objectivePeriodOf,
  ritualPageLink,
  ritualTaskLink,
} from '@prisme/domain';
import type { RitualCadence } from '@prisme/domain';
import { docIdKey } from '@prisme/connectors';
import type {
  AdherenceRecord,
  AdoptionCandidateRecord,
  AdoptionRecord,
  AppendEventInput,
  ApiStore,
  AuditRetentionRecord,
  SelectionSettingRecord,
  SignalsLabelRecord,
  AreaMappingRecord,
  RoleBindingRecord,
  AreaRecord,
  AreaWeightRecord,
  BackfillCoverageRecord,
  CapacityCompletionRecord,
  UnattributedRecord,
  CapacityWeekRecord,
  CaptureRecord,
  CompletionRecord,
  ConflictRecord,
  CreateAreaInput,
  CreateInitiativeInput,
  CreationIntentInput,
  CreationIntentRecord,
  DecideOutcome,
  EventRecord,
  ExternalWriteRecord,
  IntentEntityKind,
  InitiativeFilter,
  InitiativeRecord,
  KeyResultRecord,
  MeasurementRecord,
  ObjectiveRecord,
  Paged,
  PageRequest,
  ProjectRecord,
  ReviewRecord,
  RitualRecord,
  RitualWriteOutcome,
  RollupRecord,
  ScoreRecord,
  SyncStateRecord,
  TakeawayRecord,
  TaskHolder,
  TaskRecord,
  UpdateAreaInput,
  UpdateInitiativeInput,
} from './types.js';

/**
 * The store, in SQL.
 *
 * Every statement is a tagged template, which postgres.js turns into a
 * parameterised query — **no value is ever concatenated into SQL**
 * (docs/14-threat-model.md §5). Conditional filters are nested fragments rather
 * than string building, which is why a search term arrives as a parameter even
 * though it changes the shape of the `where` clause.
 *
 * Two details carried over from apps/sync/src/state/postgres.ts, for the same
 * reasons, found the same way — by running a pass against a real database:
 *
 *   - **Dates cross as text.** `to_char(col, 'YYYY-MM-DD')` on the way out,
 *     `${text}::date` on the way in. A deadline is a calendar fact in whole
 *     days; a driver handing back a `Date` at local midnight is an off-by-one
 *     that appears at 23:00 and is gone by morning.
 *   - **Timestamps are sent as ISO text.** `createDatabase` wraps the driver in
 *     Drizzle, and Drizzle replaces the shared client's `timestamptz`
 *     serializer with the identity function. A tagged template on the same
 *     client then hands the driver a `Date` where it wants a string, and the
 *     failure is a `TypeError` from inside the socket writer naming neither the
 *     column nor the statement.
 *
 * The `search` filter deliberately does not build a `like` pattern. `%` and `_`
 * in a user's search term would otherwise be wildcards they did not ask for —
 * harmless here, but the habit of shaping a pattern out of untrusted text is
 * the one worth not having.
 */

type Sql = postgres.Sql;
type Tx = postgres.TransactionSql;

function stamp(value: Date | null | undefined): string | null {
  return value === null || value === undefined ? null : value.toISOString();
}

/**
 * Tie a ritual to the recurring task it is measured from, or untie it (S2).
 *
 * The binding is a row in `entity_external_ref` — the join the backfill reads
 * adherence through, and what tells the reconciler the task is taken — with a
 * human link beside it in the ledger. A ritual holds at most one: the task
 * before is unbound and unlinked first, so it can be offered again rather than
 * sit in the ledger as a decision nothing honours.
 *
 * A task another entity holds is refused here, before the insert, rather than
 * by guard 1's unique index: a constraint violation would abort the caller's
 * transaction, and the answer is a sentence for a person, not a 500. Nothing is
 * written to the task tool — the task stays the task tool's, exactly as it is.
 */
/** Thrown inside a ritual write's transaction so the refusal rolls it back. */
class RitualRefusal extends Error {
  constructor(readonly refusal: 'task_bound_elsewhere') {
    super(refusal);
  }
}

/** A ritual write, with a refusal thrown inside it turned back into an answer. */
async function refusable(write: () => Promise<RitualWriteOutcome>): Promise<RitualWriteOutcome> {
  try {
    return await write();
  } catch (error) {
    if (error instanceof RitualRefusal) return { ok: false, refusal: error.refusal };
    throw error;
  }
}

async function tieRitualTask(
  tx: Tx,
  ritualId: string,
  externalTaskId: string | null,
  at: Date,
): Promise<'ok' | 'task_bound_elsewhere'> {
  if (externalTaskId !== null) {
    const held = await tx<{ prisme_id: string }[]>`
      select prisme_id from entity_external_ref
      where kind = 'task' and external_id = ${externalTaskId}`;
    const holder = held[0];
    if (holder !== undefined) {
      return holder.prisme_id === ritualId ? 'ok' : 'task_bound_elsewhere';
    }
  }

  await tx`
    delete from entity_external_ref
    where prisme_id = ${ritualId} and prisme_kind = 'ritual' and kind = 'task'`;
  await tx`
    delete from entity_link
    where prisme_id = ${ritualId} and external_kind = 'task'`;

  if (externalTaskId !== null) {
    await tx`
      insert into entity_external_ref (prisme_id, prisme_kind, kind, external_id)
      values (${ritualId}, 'ritual', 'task', ${externalTaskId})`;
    await tx`
      insert into entity_link
        (prisme_id, external_kind, external_id, match_rule, confidence, decided_by, decided_at)
      values (${ritualId}, 'task', ${externalTaskId}, 'manual', 'manual', 'human',
              ${stamp(at)}::timestamptz)`;
  }
  return 'ok';
}

/**
 * The estimates an adopted initiative starts with.
 *
 * Adoption says *this already exists* and nothing about how big or how valuable
 * it is, but the four estimates are NOT NULL and an initiative without them
 * cannot be scored at all. The middle of the scale is the least wrong
 * placeholder: it ranks the item in the middle of the inbox, where the next
 * review replaces every one of these. The same number, for the same reason, as
 * the intent channel's capture in `apps/sync/src/state/postgres.ts`.
 */
const ADOPT_ESTIMATE = 3;

/** Thrown inside a bulk ignore's transaction to roll it back when the set no longer holds. */
const STALE_SELECTION = new Error('the selection no longer holds');

function instant(value: Date | string | null | undefined): Date | null {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return value;
  const at = new Date(value.replace(' ', 'T').replace(/([+-]\d{2})$/, '$1:00'));
  if (Number.isNaN(at.getTime())) {
    throw new Error('a timestamp column did not parse; the database schema and this code disagree');
  }
  return at;
}

function required(value: Date | string | null | undefined, column: string): Date {
  const parsed = instant(value);
  if (parsed === null) throw new Error(`${column} is NOT NULL but arrived empty`);
  return parsed;
}

/**
 * A `jsonb` column, read back.
 *
 * **Every read of a `jsonb` column selects it as `::text`**, and this is the
 * only place it is parsed. That is not decoration: it makes the reader
 * deterministic across the two clients this codebase has built against.
 *
 * The driver parses `jsonb` on the way out, so what arrives here depends on
 * what the column holds. An *object* arrives as an object and this returns it.
 * A jsonb **string** — which is what `event_log.before`/`after` hold when a
 * field changes from `'next'` to `'done'` — arrives as a `string`, and a
 * string is indistinguishable from raw JSON text. `JSON.parse('done')` throws,
 * so `GET /events` answered `500` on the client the application actually runs
 * while passing on the bare one the integration suite used to build. Selecting
 * `::text` removes the ambiguity at the source: `jsonb::text` is always valid
 * JSON, and it is always text.
 *
 * It was previously documented here as "the driver hands `jsonb` over as
 * **text**". That was true of the bare client and false of the wrapped one,
 * which is the whole of W16's finding.
 */
function json<T>(value: unknown, fallback: T): T {
  if (value === null || value === undefined) return fallback;
  if (typeof value !== 'string') return value as T;
  const parsed: unknown = JSON.parse(value);
  return parsed === null ? fallback : (parsed as T);
}

function number(value: string | number | null): number | null {
  if (value === null) return null;
  return typeof value === 'number' ? value : Number(value);
}

/** `numeric` arrives as a string from the driver; a share is a number. */
function decimal(value: string | number | null, fallback: number): number {
  return number(value) ?? fallback;
}

interface AreaRow {
  key: string;
  name: string;
  kind: 'area' | 'run' | 'signals';
  active: boolean;
  external_page_id: string | null;
  run_budget_hours_per_week: string | number | null;
  color_slot: number | null;
}

interface AreaMappingRow {
  area_key: string;
  external_project_id: string;
  external_section_id: string | null;
  is_home: boolean;
}

function toAreaMapping(row: AreaMappingRow): AreaMappingRecord {
  return {
    areaKey: row.area_key,
    externalProjectId: row.external_project_id,
    externalSectionId: row.external_section_id,
    isHome: row.is_home,
  };
}

function toArea(row: AreaRow): AreaRecord {
  return {
    key: row.key,
    name: row.name,
    kind: row.kind,
    active: row.active,
    externalPageId: row.external_page_id,
    runBudgetHoursPerWeek: number(row.run_budget_hours_per_week),
    colorSlot: row.color_slot,
  };
}

interface InitiativeRow {
  id: string;
  title: string;
  area_key: string;
  project_id: string | null;
  status: string;
  value: number;
  time_criticality: number;
  risk: number;
  size: number;
  deadline: string | null;
  earliest_start: string | null;
  planned_start: string | null;
  planned_end: string | null;
  external_page_id: string | null;
  external_anchor_id: string | null;
  origin: 'created_in_prisme' | 'adopted';
  done_at: string | null;
  dropped_reason: string | null;
  estimated: boolean;
  created_at: Date | string;
  updated_at: Date | string;
  depends_on: string[] | null;
}

function toInitiative(row: InitiativeRow): InitiativeRecord {
  return {
    id: row.id,
    title: row.title,
    areaKey: row.area_key,
    projectId: row.project_id,
    status: row.status,
    value: row.value,
    timeCriticality: row.time_criticality,
    risk: row.risk,
    size: row.size,
    deadline: row.deadline,
    earliestStart: row.earliest_start,
    plannedStart: row.planned_start,
    plannedEnd: row.planned_end,
    externalPageId: row.external_page_id,
    externalAnchorId: row.external_anchor_id,
    origin: row.origin,
    doneAt: row.done_at,
    droppedReason: row.dropped_reason,
    estimated: row.estimated,
    createdAt: required(row.created_at, 'initiative.created_at'),
    updatedAt: required(row.updated_at, 'initiative.updated_at'),
    dependsOn: row.depends_on ?? [],
  };
}

export function createPostgresStore(client: Sql): ApiStore {
  /** The initiative projection, reused by every read that returns one. */
  const initiativeColumns = client`
    i.id::text,
    i.title,
    i.area_key,
    i.project_id::text,
    i.status,
    i.value,
    i.time_criticality,
    i.risk,
    i.size,
    to_char(i.deadline, 'YYYY-MM-DD') as deadline,
    to_char(i.earliest_start, 'YYYY-MM-DD') as earliest_start,
    to_char(i.planned_start, 'YYYY-MM-DD') as planned_start,
    to_char(i.planned_end, 'YYYY-MM-DD') as planned_end,
    i.external_page_id,
    i.external_anchor_id,
    i.origin,
    to_char(i.done_at, 'YYYY-MM-DD') as done_at,
    i.dropped_reason,
    i.estimated,
    i.created_at,
    i.updated_at,
    (select array_agg(d.depends_on_id::text order by d.depends_on_id)
       from initiative_dependency d where d.initiative_id = i.id) as depends_on`;

  async function readInitiative(id: string): Promise<InitiativeRecord | undefined> {
    const rows = await client<InitiativeRow[]>`
      select ${initiativeColumns} from initiative i where i.id = ${id}::uuid`;
    const row = rows[0];
    return row === undefined ? undefined : toInitiative(row);
  }

  async function readProject(id: string): Promise<ProjectRecord | undefined> {
    const rows = await client<ProjectRow[]>`
      select ${projectColumns} from project p where p.id = ${id}::uuid`;
    const row = rows[0];
    return row === undefined ? undefined : toProject(row);
  }

  const projectColumns = client`
    p.id::text,
    p.name,
    p.area_key,
    p.status,
    to_char(p.deadline, 'YYYY-MM-DD') as deadline,
    p.sections,
    p.external_page_id,
    p.external_project_id,
    p.origin,
    p.created_at,
    p.updated_at,
    (select count(*) from initiative i where i.project_id = p.id) as initiative_count`;

  interface ProjectRow {
    id: string;
    name: string;
    area_key: string;
    status: string;
    deadline: string | null;
    sections: string[];
    external_page_id: string | null;
    external_project_id: string | null;
    origin: 'created_in_prisme' | 'adopted';
    created_at: Date | string;
    updated_at: Date | string;
    initiative_count: string | number;
  }

  function toProject(row: ProjectRow): ProjectRecord {
    return {
      id: row.id,
      name: row.name,
      areaKey: row.area_key,
      status: row.status,
      deadline: row.deadline,
      sections: row.sections,
      externalPageId: row.external_page_id,
      externalProjectId: row.external_project_id,
      origin: row.origin,
      initiativeCount: Number(row.initiative_count),
      createdAt: required(row.created_at, 'project.created_at'),
      updatedAt: required(row.updated_at, 'project.updated_at'),
    };
  }

  /**
   * `progress_computed` for a key result comes from the initiatives that serve
   * it, not from an anchor subtree of its own.
   *
   * docs/10-model.md §7 defines it as "tasks done ÷ total", and a key result's
   * own anchor is bound by the reconciler in `entity_external_ref` rather than
   * in `task_mirror.anchor_for`, which references an initiative. The work that
   * serves the key result is where its tasks actually are — and it is the more
   * honest denominator anyway: a key result with no initiatives serving it has
   * nothing to compute from, which is what `null` says.
   */
  const keyResultColumns = client`
    k.id::text,
    k.objective_id::text,
    k.statement,
    k.sub_objective,
    k.target,
    k.unit,
    k.progress_self,
    k.external_anchor_id,
    k.created_at,
    (select array_agg(s.initiative_id::text order by s.initiative_id)
       from key_result_served_by s where s.key_result_id = k.id) as served_by,
    (select count(*) from key_result_measurement m where m.key_result_id = k.id)
      as measurement_count,
    (select count(*) from task_mirror t
       join key_result_served_by s on s.initiative_id = t.anchor_for
      where s.key_result_id = k.id and not t.is_anchor) as task_total,
    (select count(*) from task_mirror t
       join key_result_served_by s on s.initiative_id = t.anchor_for
      where s.key_result_id = k.id and not t.is_anchor and t.completed) as task_done`;

  // -------------------------------------------------------------------------
  // Captures and the creation ledger (W15)
  // -------------------------------------------------------------------------

  interface CaptureRow {
    id: string;
    title: string;
    area_key: string;
    external_project_id: string | null;
    external_section_id: string | null;
    external_task_id: string | null;
    promoted_to: string | null;
    promoted_at: Date | string | null;
    created_at: Date | string;
    updated_at: Date | string;
  }

  function toCapture(row: CaptureRow): CaptureRecord {
    return {
      id: row.id,
      title: row.title,
      areaKey: row.area_key,
      externalProjectId: row.external_project_id,
      externalSectionId: row.external_section_id,
      externalTaskId: row.external_task_id,
      promotedTo: row.promoted_to,
      promotedAt: instant(row.promoted_at),
      createdAt: required(row.created_at, 'capture.created_at'),
      updatedAt: required(row.updated_at, 'capture.updated_at'),
    };
  }

  interface IntentRow {
    id: string;
    entity_kind: IntentEntityKind;
    entity_id: string;
    tool: 'task' | 'document';
    object_kind: CreationIntentRecord['objectKind'];
    ordinal: number;
    draft: unknown;
    idempotency_key: string;
    state: CreationIntentRecord['state'];
    external_id: string | null;
    requires: string | null;
    attempts: number;
    last_error: string | null;
    template_id: string | null;
    created_at: Date | string;
    updated_at: Date | string;
  }

  function toIntent(row: IntentRow): CreationIntentRecord {
    return {
      id: row.id,
      entityKind: row.entity_kind,
      entityId: row.entity_id,
      tool: row.tool,
      objectKind: row.object_kind,
      ordinal: Number(row.ordinal),
      draft: json<Record<string, unknown>>(row.draft, {}),
      idempotencyKey: row.idempotency_key,
      state: row.state,
      externalId: row.external_id,
      requires: row.requires,
      attempts: Number(row.attempts),
      lastError: row.last_error,
      templateId: row.template_id,
      createdAt: required(row.created_at, 'creation_intent.created_at'),
      updatedAt: required(row.updated_at, 'creation_intent.updated_at'),
    };
  }

  const intentColumns = client`
    c.id::text, c.entity_kind, c.entity_id::text, c.tool, c.object_kind, c.ordinal,
    c.draft::text, c.idempotency_key::text, c.state, c.external_id, c.requires::text,
    c.attempts, c.last_error, c.template_id, c.created_at, c.updated_at`;

  /** The same list without the alias, for a `returning` clause, which has none. */
  const intentReturning = client`
    id::text, entity_kind, entity_id::text, tool, object_kind, ordinal,
    draft::text, idempotency_key::text, state, external_id, requires::text,
    attempts, last_error, template_id, created_at, updated_at`;

  /**
   * Write a batch of intents for one entity, resolving the positional
   * `requiresIndex` into a real foreign key as it goes.
   *
   * Sequential rather than one multi-row insert, because a row's `requires`
   * needs the id of a row inserted earlier in the same batch. The batches are
   * a project's sections — single digits — so the round trips cost nothing
   * next to being able to read what this does.
   *
   * `on conflict … do update` on the one-per-slot index is the no-duplicate
   * guard: asking twice for the same object updates the row rather than
   * enqueueing a second creation. A slot that is already **satisfied** keeps
   * its id and its state; re-requesting a page that exists must not blank the
   * reference to it.
   *
   * **The draft is stringified explicitly**, as every other `jsonb` write in
   * this file is. `sql.json()` works on a bare postgres.js client and fails
   * on the one the API actually runs with: `createDatabase` wraps it in
   * Drizzle, which replaces the driver's serializers, and the object reaches
   * the socket writer as an object. The failure is a `TypeError` from inside
   * the driver naming neither the column nor the statement — the same shape
   * of trap W04 recorded for `timestamptz`, and invisible to the integration
   * suite because its harness builds a *bare* client.
   */
  async function writeIntents(
    tx: Tx,
    entityKind: IntentEntityKind,
    entityId: string,
    intents: readonly CreationIntentInput[],
    keyFor: (slot: string) => string,
  ): Promise<readonly CreationIntentRecord[]> {
    const written: CreationIntentRecord[] = [];
    const idByIndex = new Map<number, string>();

    for (const [index, intent] of intents.entries()) {
      const requires =
        intent.requiresIndex === undefined ? null : (idByIndex.get(intent.requiresIndex) ?? null);
      const slot = `${entityKind}:${entityId}:${intent.objectKind}:${String(intent.ordinal)}`;

      const rows = await tx<IntentRow[]>`
        insert into creation_intent
          (entity_kind, entity_id, tool, object_kind, ordinal, draft, idempotency_key, requires,
           template_id)
        values (${entityKind}, ${entityId}::uuid, ${intent.tool}, ${intent.objectKind},
                ${intent.ordinal}, ${JSON.stringify(intent.draft)}::jsonb, ${keyFor(slot)}::uuid,
                ${requires}::uuid, ${intent.templateId ?? null})
        on conflict (entity_kind, entity_id, object_kind, ordinal) do update
          set draft = excluded.draft,
              requires = excluded.requires,
              template_id = excluded.template_id,
              updated_at = now()
          where creation_intent.state <> 'satisfied'
        returning ${intentReturning}`;

      const row = rows[0];
      if (row === undefined) {
        // `do update … where` matched nothing: the slot is already satisfied,
        // so read it back rather than reporting a write that did not happen.
        const existing = await tx<IntentRow[]>`
          select ${intentColumns} from creation_intent c
          where c.entity_kind = ${entityKind} and c.entity_id = ${entityId}::uuid
            and c.object_kind = ${intent.objectKind} and c.ordinal = ${intent.ordinal}`;
        const found = existing[0];
        if (found !== undefined) {
          idByIndex.set(index, found.id);
          written.push(toIntent(found));
        }
        continue;
      }

      idByIndex.set(index, row.id);
      written.push(toIntent(row));
    }

    return written;
  }

  return {
    bindings: {
      async list(): Promise<readonly RoleBindingRecord[]> {
        const rows = await client<
          {
            role: string;
            external_id: string;
            title: string | null;
            link_id: string | null;
            checked_at: Date | string | null;
            check_error: string | null;
            templates: string | null;
            date_property: string | null;
            date_properties: string | null;
            area_property: string | null;
            relation_properties: string | null;
            success_property: string | null;
            number_properties: string | null;
          }[]
        >`
          select role, external_id, title, link_id, checked_at, check_error, templates::text,
                 date_property, date_properties::text, area_property, relation_properties::text,
                 success_property, number_properties::text
          from role_binding order by role`;
        return rows.map((row) => ({
          role: row.role,
          externalId: row.external_id,
          title: row.title,
          linkId: row.link_id,
          checkedAt: row.checked_at === null ? null : new Date(row.checked_at),
          checkError: row.check_error,
          templates: json<RoleBindingRecord['templates']>(row.templates, null),
          dateProperty: row.date_property,
          dateProperties: json<RoleBindingRecord['dateProperties']>(row.date_properties, null),
          areaProperty: row.area_property,
          relationProperties: json<RoleBindingRecord['relationProperties']>(
            row.relation_properties,
            null,
          ),
          successProperty: row.success_property,
          numberProperties: json<RoleBindingRecord['numberProperties']>(
            row.number_properties,
            null,
          ),
        }));
      },

      async put(record: RoleBindingRecord): Promise<void> {
        // Stringified explicitly, as every `jsonb` write here is — see the note
        // on `writeIntents` for why `sql.json()` is not safe on this client.
        const templates = record.templates === null ? null : JSON.stringify(record.templates);
        const dateProperties =
          record.dateProperties === null ? null : JSON.stringify(record.dateProperties);
        const relationProperties =
          record.relationProperties === null ? null : JSON.stringify(record.relationProperties);
        const numberProperties =
          record.numberProperties === null ? null : JSON.stringify(record.numberProperties);
        await client`
          insert into role_binding (role, external_id, tool, title, link_id, checked_at, check_error,
                                    templates, date_property, date_properties, area_property,
                                    relation_properties, success_property, number_properties,
                                    updated_at)
          values (${record.role}, ${record.externalId}, 'doc', ${record.title}, ${record.linkId},
                  ${record.checkedAt?.toISOString() ?? null}::timestamptz, ${record.checkError},
                  ${templates}::jsonb, ${record.dateProperty}, ${dateProperties}::jsonb,
                  ${record.areaProperty}, ${relationProperties}::jsonb,
                  ${record.successProperty}, ${numberProperties}::jsonb, now())
          on conflict (role) do update set
            external_id = excluded.external_id,
            title = excluded.title,
            link_id = excluded.link_id,
            checked_at = excluded.checked_at,
            check_error = excluded.check_error,
            templates = excluded.templates,
            date_property = excluded.date_property,
            date_properties = excluded.date_properties,
            area_property = excluded.area_property,
            relation_properties = excluded.relation_properties,
            success_property = excluded.success_property,
            number_properties = excluded.number_properties,
            updated_at = now()`;
      },

      async setDateProperty(role: string, property: string | null): Promise<boolean> {
        const rows = await client`
          update role_binding set date_property = ${property}, updated_at = now()
          where role = ${role} returning role`;
        return rows.length > 0;
      },

      async setAreaProperty(role: string, property: string | null): Promise<boolean> {
        const rows = await client`
          update role_binding set area_property = ${property}, updated_at = now()
          where role = ${role} returning role`;
        return rows.length > 0;
      },

      async setSuccessProperty(role: string, property: string | null): Promise<boolean> {
        const rows = await client`
          update role_binding set success_property = ${property}, updated_at = now()
          where role = ${role} returning role`;
        return rows.length > 0;
      },

      async remove(role: string): Promise<boolean> {
        const rows = await client`delete from role_binding where role = ${role} returning role`;
        return rows.length > 0;
      },
    },

    areas: {
      async list(): Promise<readonly AreaRecord[]> {
        const rows = await client<AreaRow[]>`
          select key, name, kind, active, external_page_id, run_budget_hours_per_week, color_slot
          from area order by key`;
        return rows.map(toArea);
      },

      async get(key: string): Promise<AreaRecord | undefined> {
        const rows = await client<AreaRow[]>`
          select key, name, kind, active, external_page_id, run_budget_hours_per_week, color_slot
          from area where key = ${key}`;
        const row = rows[0];
        return row === undefined ? undefined : toArea(row);
      },

      async create(input: CreateAreaInput): Promise<AreaRecord> {
        return client.begin(async (tx: Tx) => {
          const rows = await tx<AreaRow[]>`
            insert into area (key, name, kind, active, external_page_id, run_budget_hours_per_week,
                              color_slot)
            values (${input.key}, ${input.name}, ${input.kind}, ${input.active},
                    ${input.externalPageId ?? null}, ${input.runBudgetHoursPerWeek ?? null},
                    ${input.colorSlot ?? null})
            returning key, name, kind, active, external_page_id, run_budget_hours_per_week, color_slot`;

          for (const mapping of input.mappings) {
            await tx`
              insert into area_mapping (area_key, external_project_id, external_section_id, is_home)
              values (${input.key}, ${mapping.externalProjectId}, ${mapping.externalSectionId ?? null},
                      ${mapping.isHome ?? false})`;
          }

          const row = rows[0];
          if (row === undefined) throw new Error('the area insert returned no row');
          return toArea(row);
        });
      },

      async update(key: string, input: UpdateAreaInput): Promise<AreaRecord | undefined> {
        // `coalesce(${value}, column)` leaves a field alone when it was not
        // sent. An explicit null is a separate parameter, so "clear it" and
        // "do not touch it" stay distinguishable — which a single coalesce
        // cannot express, and a spread of the parsed body would erase.
        const rows = await client<AreaRow[]>`
          update area set
            name = coalesce(${input.name ?? null}, name),
            active = coalesce(${input.active ?? null}, active),
            external_page_id = case when ${input.externalPageId === undefined}
                                 then external_page_id else ${input.externalPageId ?? null} end,
            run_budget_hours_per_week = case when ${input.runBudgetHoursPerWeek === undefined}
                                 then run_budget_hours_per_week
                                 else ${input.runBudgetHoursPerWeek ?? null} end,
            color_slot = case when ${input.colorSlot === undefined}
                                 then color_slot else ${input.colorSlot ?? null} end
          where key = ${key}
          returning key, name, kind, active, external_page_id, run_budget_hours_per_week, color_slot`;
        const row = rows[0];
        return row === undefined ? undefined : toArea(row);
      },

      async mappings(): Promise<readonly AreaMappingRecord[]> {
        const rows = await client<AreaMappingRow[]>`
          select area_key, external_project_id, external_section_id, is_home
          from area_mapping
          order by area_key, external_project_id, external_section_id nulls first`;
        return rows.map(toAreaMapping);
      },

      async replaceMappings(key, mappings): Promise<readonly AreaMappingRecord[]> {
        return client.begin(async (tx: Tx) => {
          await tx`delete from area_mapping where area_key = ${key}`;
          for (const mapping of mappings) {
            await tx`
              insert into area_mapping (area_key, external_project_id, external_section_id, is_home)
              values (${key}, ${mapping.externalProjectId}, ${mapping.externalSectionId ?? null},
                      ${mapping.isHome ?? false})`;
          }
          const rows = await tx<AreaMappingRow[]>`
            select area_key, external_project_id, external_section_id, is_home
            from area_mapping where area_key = ${key}
            order by external_project_id, external_section_id nulls first`;
          return rows.map(toAreaMapping);
        });
      },

      async weights(year?: number): Promise<readonly AreaWeightRecord[]> {
        const rows = await client<{ area_key: string; year: number; weight_pct: string }[]>`
          select area_key, year, weight_pct from area_weight
          ${year === undefined ? client`` : client`where year = ${year}`}
          order by year, area_key`;
        return rows.map((row) => ({
          areaKey: row.area_key,
          year: row.year,
          weightPct: decimal(row.weight_pct, 0),
        }));
      },

      async putWeight(areaKey: string, year: number, weightPct: number): Promise<number | null> {
        const rows = await client<{ previous: string | null }[]>`
          with prior as (
            select weight_pct from area_weight where area_key = ${areaKey} and year = ${year}
          ), upserted as (
            insert into area_weight (area_key, year, weight_pct)
            values (${areaKey}, ${year}, ${weightPct})
            on conflict (area_key, year) do update set weight_pct = excluded.weight_pct
            returning 1
          )
          select (select weight_pct from prior) as previous from upserted`;
        return number(rows[0]?.previous ?? null);
      },
    },

    capacity: {
      async weeks(from, to): Promise<readonly CapacityWeekRecord[]> {
        const rows = await client<
          {
            week_start: string;
            area_key: string;
            completions: number;
            minutes: number;
            minutes_recorded: number;
            minutes_declared: number;
            minutes_default: number;
          }[]
        >`
          select to_char(week_start, 'YYYY-MM-DD') as week_start, area_key, completions, minutes,
                 minutes_recorded, minutes_declared, minutes_default
          from capacity_week
          where week_start >= ${from}::date and week_start < ${to}::date
          order by week_start, area_key`;

        return rows.map((row) => ({
          weekStart: row.week_start,
          areaKey: row.area_key,
          completions: Number(row.completions),
          minutes: Number(row.minutes),
          minutesRecorded: Number(row.minutes_recorded),
          minutesDeclared: Number(row.minutes_declared),
          minutesDefault: Number(row.minutes_default),
        }));
      },

      async unattributed(from, to): Promise<readonly UnattributedRecord[]> {
        // What the chart left out: a completion the last refresh gave no
        // attributed row. The mapping test is the backfill's, so this is the
        // same exclusion rather than a second guess at it.
        const rows = await client<
          {
            external_project_id: string | null;
            external_section_id: string | null;
            completions: number | string;
            partly_mapped: boolean;
          }[]
        >`
          select h.external_project_id, h.external_section_id,
                 count(*) as completions,
                 exists (select 1 from area_mapping m
                         where m.external_project_id = h.external_project_id
                           and m.external_section_id is not null) as partly_mapped
          from completion_history h
          left join capacity_completion c
            on c.external_task_id = h.external_task_id and c.completed_at = h.completed_at
          where c.external_task_id is null
            and h.completed_at >= ${stamp(from)}::timestamptz
            and h.completed_at <  ${stamp(to)}::timestamptz
          group by h.external_project_id, h.external_section_id
          order by count(*) desc, h.external_project_id nulls last,
                   h.external_section_id nulls first`;
        return rows.map((row) => ({
          externalProjectId: row.external_project_id,
          externalSectionId: row.external_section_id,
          completions: Number(row.completions),
          partlyMapped: row.partly_mapped,
        }));
      },

      async completions(areaKey, from, to): Promise<readonly CapacityCompletionRecord[]> {
        const rows = await client<
          {
            external_task_id: string;
            completed_at: Date | string;
            area_key: string;
            lane: string;
            minutes: number;
            minutes_source: string;
            content: string | null;
          }[]
        >`
          select c.external_task_id, c.completed_at, c.area_key, c.lane, c.minutes,
                 c.minutes_source, h.content
          from capacity_completion c
          left join completion_history h
            on h.external_task_id = c.external_task_id and h.completed_at = c.completed_at
          where c.area_key = ${areaKey}
            and c.completed_at >= ${stamp(from)}::timestamptz
            and c.completed_at <  ${stamp(to)}::timestamptz
          order by c.completed_at desc, c.external_task_id`;

        return rows.map((row) => ({
          externalTaskId: row.external_task_id,
          completedAt: required(row.completed_at, 'capacity_completion.completed_at'),
          areaKey: row.area_key,
          lane: row.lane as CapacityCompletionRecord['lane'],
          minutes: Number(row.minutes),
          minutesSource: row.minutes_source as CapacityCompletionRecord['minutesSource'],
          content: row.content,
        }));
      },

      async coverage(): Promise<BackfillCoverageRecord | undefined> {
        // One row, like `sync_cursor` — `backfill_cursor`'s CHECK enforces it.
        const rows = await client<
          { covered_from: Date | string; covered_through: Date | string }[]
        >`
          select covered_from, covered_through from backfill_cursor where id = 'singleton'`;

        const row = rows[0];
        return row === undefined
          ? undefined
          : {
              coveredFrom: required(row.covered_from, 'backfill_cursor.covered_from'),
              coveredThrough: required(row.covered_through, 'backfill_cursor.covered_through'),
            };
      },
    },

    initiatives: {
      async list(filter: InitiativeFilter): Promise<readonly InitiativeRecord[]> {
        const rows = await client<InitiativeRow[]>`
          select ${initiativeColumns}
          from initiative i
          where true
            ${
              filter.areaKeys === undefined
                ? client``
                : client`and i.area_key = any(${filter.areaKeys as string[]}::text[])`
            }
            ${
              filter.statuses === undefined
                ? client``
                : client`and i.status = any(${filter.statuses as string[]}::text[])`
            }
            ${
              filter.projectId === undefined
                ? client``
                : client`and i.project_id = ${filter.projectId}::uuid`
            }
            ${
              filter.hasDeadline === undefined
                ? client``
                : filter.hasDeadline
                  ? client`and i.deadline is not null`
                  : client`and i.deadline is null`
            }
            ${
              filter.search === undefined
                ? client``
                : client`and position(lower(${filter.search}) in lower(i.title)) > 0`
            }
          order by i.created_at, i.id`;
        return rows.map(toInitiative);
      },

      get: readInitiative,

      async create(input: CreateInitiativeInput): Promise<InitiativeRecord> {
        const id = await client.begin(async (tx: Tx) => {
          const rows = await tx<{ id: string }[]>`
            insert into initiative
              (title, area_key, project_id, status, value, time_criticality, risk, size,
               deadline, earliest_start, external_page_id, origin)
            values (${input.title}, ${input.areaKey}, ${input.projectId ?? null}::uuid,
                    ${input.status}, ${input.value}, ${input.timeCriticality}, ${input.risk},
                    ${input.size}, ${input.deadline ?? null}::date,
                    ${input.earliestStart ?? null}::date, ${input.externalPageId ?? null},
                    ${input.origin})
            returning id::text`;

          const created = rows[0];
          if (created === undefined) throw new Error('the initiative insert returned no row');

          for (const dependency of input.dependsOn) {
            await tx`
              insert into initiative_dependency (initiative_id, depends_on_id)
              values (${created.id}::uuid, ${dependency}::uuid)`;
          }
          return created.id;
        });

        const created = await readInitiative(id);
        if (created === undefined)
          throw new Error('the initiative vanished between insert and read');
        return created;
      },

      async update(
        id: string,
        input: UpdateInitiativeInput,
      ): Promise<InitiativeRecord | undefined> {
        const rows = await client<{ id: string }[]>`
          update initiative set
            title = coalesce(${input.title ?? null}, title),
            area_key = coalesce(${input.areaKey ?? null}, area_key),
            project_id = case when ${input.projectId === undefined}
                           then project_id else ${input.projectId ?? null}::uuid end,
            value = coalesce(${input.value ?? null}, value),
            time_criticality = coalesce(${input.timeCriticality ?? null}, time_criticality),
            risk = coalesce(${input.risk ?? null}, risk),
            size = coalesce(${input.size ?? null}, size),
            -- Any estimate written is somebody's judgement, the same value
            -- included: that is how a placeholder is confirmed (S5).
            estimated = estimated or ${
              input.value !== undefined ||
              input.timeCriticality !== undefined ||
              input.risk !== undefined ||
              input.size !== undefined
            },
            deadline = case when ${input.deadline === undefined}
                         then deadline else ${input.deadline ?? null}::date end,
            earliest_start = case when ${input.earliestStart === undefined}
                         then earliest_start else ${input.earliestStart ?? null}::date end,
            external_page_id = case when ${input.externalPageId === undefined}
                         then external_page_id else ${input.externalPageId ?? null} end,
            dropped_reason = case when ${input.droppedReason === undefined}
                         then dropped_reason else ${input.droppedReason ?? null} end,
            updated_at = now()
          where id = ${id}::uuid
          returning id::text`;
        if (rows[0] === undefined) return undefined;
        return readInitiative(id);
      },

      async setStatus(id, to, reason, at, actor): Promise<void> {
        // The status and its event commit together: a failure between them must
        // not leave a change with no record of it, and the lock is what keeps
        // two requests from both reading the same `before`.
        await client.begin(async (tx: Tx) => {
          const rows = await tx<{ status: string }[]>`
            select status from initiative where id = ${id}::uuid for update`;
          const current = rows[0];
          if (current === undefined || current.status === to) return;

          // `done` carries the day it finished: the table refuses the status
          // without it, and a completion with no date is a KPI that cannot be
          // drawn. A drop carries its reason for the same kind of reason — an
          // unexplained drop is indistinguishable from a deletion.
          await tx`
            update initiative set
              status = ${to},
              done_at = case
                          when ${to}::text = 'done' and status <> 'done' then ${stamp(at)}::date
                          when ${to}::text = 'done' then coalesce(done_at, ${stamp(at)}::date)
                          else done_at
                        end,
              dropped_reason = case
                                 when ${to}::text = 'dropped' then coalesce(${reason ?? null}, dropped_reason)
                                 else dropped_reason
                               end,
              updated_at = now()
            where id = ${id}::uuid`;

          await tx`
            insert into event_log
              (kind, entity_kind, entity_id, field, before, after, actor, occurred_at)
            values ('status_changed', 'initiative', ${id}, 'status',
                    ${JSON.stringify(current.status)}::jsonb, ${JSON.stringify(to)}::jsonb,
                    ${actor}, ${stamp(at)}::timestamptz)`;
        });
      },

      /**
       * Convert an initiative into a key result — S1 of docs/19-how-it-works.md.
       *
       * One transaction, so there is no instant at which the work is both an
       * initiative and a key result, or neither:
       *
       * 1. The key result is inserted under the objective.
       * 2. The initiative's task, if it has one, **moves** to the key result —
       *    the same delete-then-insert as a capture's promotion, so guard 1
       *    never sees two owners — and `key_result.external_anchor_id` names
       *    it. The ledger records the decision. From the next pass the
       *    reconciler treats the task as taken (`boundElsewhere`): the label it
       *    kept is not a request, and nothing writes to it as an anchor.
       * 3. The initiative is dropped, with a reason saying what it became, so
       *    its history stays readable and its score leaves the ranking.
       * 4. Both changes reach the event log.
       *
       * A decided task link that is not bound yet is refused rather than
       * guessed at: binding it is the reconciler's next pass, and moving a
       * binding that does not exist would leave the pass to bind the task to a
       * dropped initiative instead.
       */
      async convertToKeyResult(input) {
        return client.begin(async (tx: Tx) => {
          const initiatives = await tx<{ status: string; external_anchor_id: string | null }[]>`
            select status, external_anchor_id from initiative
            where id = ${input.initiativeId}::uuid
            for update`;
          const initiative = initiatives[0];
          const objectives = await tx<{ status: string }[]>`
            select status from objective where id = ${input.objectiveId}::uuid for update`;
          const objective = objectives[0];
          if (initiative === undefined || objective === undefined) return undefined;

          if (!['inbox', 'later', 'next', 'now', 'waiting'].includes(initiative.status)) {
            return { ok: false as const, refusal: 'initiative_closed' as const };
          }
          if (!['draft', 'active'].includes(objective.status)) {
            return { ok: false as const, refusal: 'objective_closed' as const };
          }

          const unbound = await tx<{ external_id: string }[]>`
            select l.external_id from entity_link l
            where l.prisme_id = ${input.initiativeId}
              and l.external_kind = 'task'
              and not exists (
                select 1 from entity_external_ref r
                where r.prisme_id = l.prisme_id and r.kind = 'task'
                  and r.external_id = l.external_id
              )`;
          if (unbound.length > 0) {
            return { ok: false as const, refusal: 'link_not_bound' as const };
          }

          const anchor = initiative.external_anchor_id;
          const inserted = await tx<{ id: string }[]>`
            insert into key_result (objective_id, statement, target, unit, external_anchor_id)
            values (${input.objectiveId}::uuid, ${input.statement}, ${input.target}, ${input.unit},
                    ${anchor})
            returning id::text`;
          const keyResult = inserted[0];
          if (keyResult === undefined) throw new Error('the key result insert returned no row');

          if (anchor !== null) {
            await tx`
              delete from entity_external_ref
              where prisme_id = ${input.initiativeId} and kind = 'task'
                and external_id = ${anchor}`;
            await tx`
              insert into entity_external_ref (prisme_id, prisme_kind, kind, external_id)
              values (${keyResult.id}, 'key_result', 'task', ${anchor})`;
            await tx`
              insert into entity_link
                (prisme_id, external_kind, external_id, match_rule, confidence, decided_by,
                 decided_at)
              values (${keyResult.id}, 'task', ${anchor}, 'manual', 'manual', 'human',
                      ${stamp(input.at)}::timestamptz)
              on conflict (prisme_id, external_kind, external_id) do nothing`;
          }

          await tx`
            update initiative set
              status = 'dropped',
              dropped_reason = ${input.droppedReason},
              external_anchor_id = null,
              updated_at = now()
            where id = ${input.initiativeId}::uuid`;

          await tx`
            insert into event_log
              (kind, entity_kind, entity_id, field, before, after, actor, occurred_at)
            values ('status_changed', 'initiative', ${input.initiativeId}, 'status',
                    ${JSON.stringify(initiative.status)}::jsonb, ${JSON.stringify('dropped')}::jsonb,
                    ${input.actor}, ${stamp(input.at)}::timestamptz)`;
          await tx`
            insert into event_log
              (kind, entity_kind, entity_id, field, before, after, actor, occurred_at)
            values ('adoption_decision', 'key_result', ${keyResult.id}, null, null,
                    ${JSON.stringify({
                      decision: 'convert',
                      fromInitiative: input.initiativeId,
                      anchorMoved: anchor !== null,
                    })}::jsonb,
                    ${input.actor}, ${stamp(input.at)}::timestamptz)`;

          return { ok: true as const, keyResultId: keyResult.id, anchorMoved: anchor !== null };
        });
      },

      async adoptInboxTask(input) {
        return client.begin(async (tx: Tx) => {
          // Serialise against a second click and against a scan's link of the
          // same task: one task, one entity (guard 1, before the index has to).
          await tx`select pg_advisory_xact_lock(hashtext(${`inbox-task:${input.externalTaskId}`}))`;
          const taken = await tx<{ one: number }[]>`
            select 1 as one from entity_external_ref
            where kind = 'task' and external_id = ${input.externalTaskId}
            union all
            select 1 from entity_link
            where external_kind = 'task' and external_id = ${input.externalTaskId}`;
          if (taken.length > 0) return { ok: false as const, refusal: 'task_taken' as const };

          // The placeholder estimates adoption writes, marked as such (S5).
          const inserted = await tx<{ id: string }[]>`
            insert into initiative
              (title, area_key, status, value, time_criticality, risk, size, origin, estimated)
            values (${input.title}, ${input.areaKey}, 'inbox',
                    ${ADOPT_ESTIMATE}, ${ADOPT_ESTIMATE}, ${ADOPT_ESTIMATE}, ${ADOPT_ESTIMATE},
                    'adopted', false)
            returning id::text`;
          const initiativeId = (inserted[0] as { id: string }).id;

          // Linked, not bound: the reconciler's pending link binds it and,
          // because the Inbox is in no area, moves the task into this one.
          await tx`
            insert into entity_link
              (prisme_id, external_kind, external_id, match_rule, confidence, decided_by, decided_at)
            values (${initiativeId}, 'task', ${input.externalTaskId}, 'manual', 'manual', 'human',
                    ${stamp(input.at)}::timestamptz)`;
          await tx`
            insert into event_log
              (kind, entity_kind, entity_id, field, before, after, actor, occurred_at)
            values ('adoption_decision', 'initiative', ${initiativeId}, null, null,
                    ${JSON.stringify({ decision: 'adopt', from: 'task_tool_inbox' })}::jsonb,
                    ${input.actor}, ${stamp(input.at)}::timestamptz)`;
          return { ok: true as const, initiativeId };
        });
      },

      async replaceDependencies(id: string, dependsOn: readonly string[]): Promise<void> {
        // One transaction, so a rejected cycle leaves the old set intact. The
        // acyclicity trigger fires per inserted edge and names the path.
        await client.begin(async (tx: Tx) => {
          await tx`delete from initiative_dependency where initiative_id = ${id}::uuid`;
          for (const dependency of dependsOn) {
            await tx`
              insert into initiative_dependency (initiative_id, depends_on_id)
              values (${id}::uuid, ${dependency}::uuid)`;
          }
        });
      },

      async latestScores(): Promise<readonly ScoreRecord[]> {
        const rows = await client<ScoreRow[]>`
          select distinct on (initiative_id)
                 initiative_id::text, method_id, method_version, score, factors::text, explain,
                 computed_at
          from initiative_score
          where is_active_method
          order by initiative_id, computed_at desc`;
        return rows.map(toScore);
      },

      async scoreHistory(id: string, limit: number): Promise<readonly ScoreRecord[]> {
        const rows = await client<ScoreRow[]>`
          select initiative_id::text, method_id, method_version, score, factors::text, explain,
                 computed_at
          from initiative_score
          where initiative_id = ${id}::uuid
          order by computed_at desc
          limit ${limit}`;
        return rows.map(toScore);
      },

      async saveScores(scores: readonly ScoreRecord[], activeMethodId: string): Promise<void> {
        // Append-only: there is no update path here, and the trigger would
        // refuse one anyway (ADR-0006).
        await client.begin(async (tx: Tx) => {
          for (const score of scores) {
            await tx`
              insert into initiative_score
                (initiative_id, method_id, method_version, score, factors, explain,
                 computed_at, is_active_method)
              values (${score.initiativeId}::uuid, ${score.methodId}, ${score.methodVersion},
                      ${score.score}, ${JSON.stringify(score.factors)}::jsonb, ${score.explain},
                      ${stamp(score.computedAt)}::timestamptz,
                      ${score.methodId === activeMethodId})`;
          }
        });
      },

      async rollups(): Promise<readonly RollupRecord[]> {
        const rows = await client<
          {
            anchor_for: string;
            total: string;
            completed: string;
            last_activity: Date | string | null;
          }[]
        >`
          select anchor_for::text,
                 count(*) as total,
                 count(*) filter (where completed) as completed,
                 max(completed_at) as last_activity
          from task_mirror
          where anchor_for is not null and not is_anchor
          group by anchor_for`;
        return rows.map((row) => ({
          initiativeId: row.anchor_for,
          totalTaskCount: Number(row.total),
          completedTaskCount: Number(row.completed),
          lastActivity: instant(row.last_activity),
        }));
      },

      async tasks(id: string): Promise<readonly TaskRecord[]> {
        const rows = await client<TaskRow[]>`
          select external_id, external_parent_id, is_anchor, completed, completed_at,
                 recorded_minutes, to_char(due, 'YYYY-MM-DD') as due, priority, observed_at
          from task_mirror
          where anchor_for = ${id}::uuid
          order by is_anchor desc, external_id`;
        return rows.map((row) => ({
          externalId: row.external_id,
          externalParentId: row.external_parent_id,
          isAnchor: row.is_anchor,
          completed: row.completed,
          completedAt: instant(row.completed_at),
          recordedMinutes: row.recorded_minutes,
          due: row.due,
          priority: row.priority,
          observedAt: required(row.observed_at, 'task_mirror.observed_at'),
        }));
      },

      async completions(since: Date): Promise<readonly CompletionRecord[]> {
        const rows = await client<
          {
            external_id: string;
            area_key: string;
            completed_at: Date | string;
            recorded_minutes: number | null;
          }[]
        >`
          select external_id, area_key, completed_at, recorded_minutes
          from task_mirror
          where completed
            and area_key is not null
            and completed_at is not null
            and completed_at > ${stamp(since)}::timestamptz
          order by completed_at`;
        return rows.map((row) => ({
          id: row.external_id,
          areaKey: row.area_key,
          completedAt: required(row.completed_at, 'task_mirror.completed_at'),
          recordedMinutes: row.recorded_minutes ?? undefined,
        }));
      },
    },

    projects: {
      async list(areaKey, page: PageRequest): Promise<Paged<ProjectRecord>> {
        const rows = await client<(ProjectRow & { total: string })[]>`
          select ${projectColumns}, count(*) over () as total
          from project p
          where true ${areaKey === undefined ? client`` : client`and p.area_key = ${areaKey}`}
          order by p.created_at, p.id
          limit ${page.limit} offset ${page.offset}`;
        return {
          items: rows.map(toProject),
          total: rows[0] === undefined ? 0 : Number(rows[0].total),
        };
      },

      get: readProject,

      async create(input): Promise<ProjectRecord> {
        const rows = await client<{ id: string }[]>`
          insert into project (name, area_key, status, deadline, sections, origin)
          values (${input.name}, ${input.areaKey}, ${input.status}, ${input.deadline ?? null}::date,
                  ${input.sections as string[]}::text[], 'created_in_prisme')
          returning id::text`;
        const created = rows[0];
        if (created === undefined) throw new Error('the project insert returned no row');
        const project = await readProject(created.id);
        if (project === undefined) throw new Error('the project vanished between insert and read');
        return project;
      },

      async update(id, input): Promise<ProjectRecord | undefined> {
        const rows = await client<{ id: string }[]>`
          update project set
            name = coalesce(${input.name ?? null}, name),
            area_key = coalesce(${input.areaKey ?? null}, area_key),
            status = coalesce(${input.status ?? null}, status),
            deadline = case when ${input.deadline === undefined}
                         then deadline else ${input.deadline ?? null}::date end,
            sections = coalesce(${(input.sections ?? null) as string[] | null}::text[], sections),
            updated_at = now()
          where id = ${id}::uuid
          returning id::text`;
        if (rows[0] === undefined) return undefined;
        return readProject(id);
      },
    },

    creations: {
      async listCaptures(filter, page: PageRequest): Promise<Paged<CaptureRecord>> {
        const rows = await client<(CaptureRow & { total: string })[]>`
          select id::text, title, area_key, external_project_id, external_section_id,
                 external_task_id, promoted_to::text, promoted_at, created_at, updated_at,
                 count(*) over () as total
          from capture
          where true ${
            filter.promoted === undefined
              ? client``
              : filter.promoted
                ? client`and promoted_to is not null`
                : client`and promoted_to is null`
          }
          order by created_at desc, id
          limit ${page.limit} offset ${page.offset}`;
        return {
          items: rows.map(toCapture),
          total: rows[0] === undefined ? 0 : Number(rows[0].total),
        };
      },

      async getCapture(id: string): Promise<CaptureRecord | undefined> {
        const rows = await client<CaptureRow[]>`
          select id::text, title, area_key, external_project_id, external_section_id,
                 external_task_id, promoted_to::text, promoted_at, created_at, updated_at
          from capture where id = ${id}::uuid`;
        const row = rows[0];
        return row === undefined ? undefined : toCapture(row);
      },

      /**
       * The capture and its intents commit together.
       *
       * Not tidiness: a capture with no task intent is a capture that never
       * becomes a task, and nothing would ever notice — the ledger is how the
       * converge pass learns there is work, so a capture missing from it is
       * silently lost rather than loudly broken.
       */
      async createCapture(input): Promise<CaptureRecord> {
        return client.begin(async (tx: Tx) => {
          const rows = await tx<CaptureRow[]>`
            insert into capture (title, area_key, external_project_id, external_section_id)
            values (${input.title}, ${input.areaKey}, ${input.externalProjectId},
                    ${input.externalSectionId ?? null})
            returning id::text, title, area_key, external_project_id, external_section_id,
                      external_task_id, promoted_to::text, promoted_at, created_at, updated_at`;
          const created = rows[0];
          if (created === undefined) throw new Error('the capture insert returned no row');

          // Planned here, inside the transaction, because the intents need
          // the id the insert just produced — and because planning outside
          // it is how a capture gets committed with no intent behind it.
          await writeIntents(tx, 'capture', created.id, input.intentsFor(created.id), input.keyFor);
          return toCapture(created);
        });
      },

      async promoteCapture(input) {
        return client.begin(async (tx: Tx) => {
          const rows = await tx<CaptureRow[]>`
            select id::text, title, area_key, external_project_id, external_section_id,
                   external_task_id, promoted_to::text, promoted_at, created_at, updated_at
            from capture where id = ${input.captureId}::uuid
            for update`;
          const capture = rows[0];
          if (capture === undefined) return undefined;

          if (capture.promoted_to !== null) {
            return {
              ok: false as const,
              reason: 'this capture has already been promoted; open the initiative it became',
            };
          }

          /*
           * A capture whose task does not exist yet has no anchor to reuse,
           * and creating the initiative anyway would leave the reconciler free
           * to make a second task for it — which is precisely the duplicate
           * the definition of done says must not appear. Refuse, and say that
           * the converge pass has not run rather than inventing a state.
           */
          if (capture.external_task_id === null) {
            return {
              ok: false as const,
              reason:
                'this capture has no task yet, so there is no anchor to reuse — run the converge pass first',
            };
          }

          const areaKey = input.areaKey ?? capture.area_key;
          const inserted = await tx<{ id: string }[]>`
            insert into initiative
              (title, area_key, project_id, status, value, time_criticality, risk, size,
               external_anchor_id, origin)
            values (${input.title}, ${areaKey}, ${input.projectId ?? null}::uuid, 'inbox',
                    ${input.value}, ${input.timeCriticality}, ${input.risk}, ${input.size},
                    ${capture.external_task_id}, 'created_in_prisme')
            returning id::text`;
          const initiative = inserted[0];
          if (initiative === undefined) throw new Error('the initiative insert returned no row');

          /*
           * The external reference **moves**. `entity_external_ref` refuses a
           * second binding of one object (guard 1), so the capture's row is
           * deleted and the initiative's inserted in the same statement pair —
           * at no instant do two entities claim the task, and at no instant
           * does neither.
           */
          await tx`
            delete from entity_external_ref
            where prisme_id = ${input.captureId} and prisme_kind = 'capture' and kind = 'task'`;
          await tx`
            insert into entity_external_ref (prisme_id, prisme_kind, kind, external_id)
            values (${initiative.id}, 'initiative', 'task', ${capture.external_task_id})
            on conflict (kind, external_id) do update set
              prisme_id = excluded.prisme_id, prisme_kind = excluded.prisme_kind`;

          await tx`
            update capture
               set promoted_to = ${initiative.id}::uuid,
                   promoted_at = ${stamp(input.at)}::timestamptz,
                   updated_at = now()
             where id = ${input.captureId}::uuid`;

          return { ok: true as const, initiativeId: initiative.id };
        });
      },

      async linkExternal(input) {
        /*
         * Which column on which table the reference lives in. A lookup rather
         * than a chain of ifs, so an unsupported pair is a missing key and not
         * a silent fall-through that binds the ref and updates nothing.
         */
        const target: Readonly<Record<string, { table: string; column: string } | undefined>> = {
          'initiative:page': { table: 'initiative', column: 'external_page_id' },
          'initiative:task': { table: 'initiative', column: 'external_anchor_id' },
          'project:page': { table: 'project', column: 'external_page_id' },
          'project:project': { table: 'project', column: 'external_project_id' },
          'capture:task': { table: 'capture', column: 'external_task_id' },
          'capture:page': undefined,
        };
        const slot = target[`${input.entityKind}:${input.objectKind}`];
        if (slot === undefined) {
          return {
            ok: false as const,
            reason: `prisme holds no ${input.objectKind} reference for a ${input.entityKind}`,
          };
        }

        try {
          await client.begin(async (tx: Tx) => {
            // Guard 1. No `on conflict`: an object already bound elsewhere
            // must raise, because binding it twice is the duplicate.
            await tx`
              insert into entity_external_ref (prisme_id, prisme_kind, kind, external_id)
              values (${input.entityId}, ${input.entityKind}, ${input.objectKind},
                      ${input.externalId})`;

            await tx`
              update ${tx(slot.table)}
                 set ${tx(slot.column)} = ${input.externalId}, updated_at = now()
               where id = ${input.entityId}::uuid`;

            await tx`
              insert into entity_link
                (prisme_id, external_kind, external_id, match_rule, confidence,
                 decided_by, decided_at)
              values (${input.entityId}, ${input.objectKind}, ${input.externalId},
                      'manual', 'manual', 'human', ${stamp(input.at)}::timestamptz)
              on conflict do nothing`;
          });
        } catch {
          /*
           * The message is prisme's, not the driver's: a constraint violation
           * from postgres quotes the key, and the key here is an external
           * identifier from a real workspace (docs/17-privacy.md).
           */
          return {
            ok: false as const,
            reason: 'that object is already bound to something else in prisme',
          };
        }

        return { ok: true as const };
      },

      /**
       * The ledger, **in the order the work will actually happen**.
       *
       * Ordering by `created_at, ordinal` alone is not enough: a project and
       * its sections are written in one transaction, so `now()` is identical
       * across every row and the project ties with its own section 0 —
       * leaving a random uuid to decide. The screen then listed a project
       * after one of its own sections, which reads as an arbitrary list on
       * the one surface whose job is to show how far an ordered process got.
       *
       * The ranks below match `apps/sync/src/create/order.ts`, so the plan
       * and the screen describing it cannot disagree.
       */
      async intents(filter, page: PageRequest): Promise<Paged<CreationIntentRecord>> {
        const rows = await client<(IntentRow & { total: string })[]>`
          select ${intentColumns}, count(*) over () as total
          from creation_intent c
          where true
            ${filter.state === undefined ? client`` : client`and c.state = ${filter.state}`}
            ${filter.entityId === undefined ? client`` : client`and c.entity_id = ${filter.entityId}::uuid`}
          order by c.created_at,
                   case c.object_kind
                     when 'project' then 0 when 'section' then 1
                     when 'task' then 2 else 3 end,
                   c.ordinal, c.id
          limit ${page.limit} offset ${page.offset}`;
        return {
          items: rows.map(toIntent),
          total: rows[0] === undefined ? 0 : Number(rows[0].total),
        };
      },

      async recordIntents(input): Promise<readonly CreationIntentRecord[]> {
        return client.begin(async (tx: Tx) =>
          writeIntents(tx, input.entityKind, input.entityId, input.intents, input.keyFor),
        );
      },

      /**
       * Back to `pending`, and the attempt counter is deliberately **not**
       * reset. A human retrying a creation for the fifth time should be able
       * to see that it is the fifth.
       */
      async retryIntent(id: string): Promise<CreationIntentRecord | undefined> {
        const rows = await client<IntentRow[]>`
          update creation_intent
             set state = 'pending', last_error = null, updated_at = now()
           where id = ${id}::uuid and state = 'failed'
          returning ${intentReturning}`;
        const row = rows[0];
        return row === undefined ? undefined : toIntent(row);
      },
    },

    okr: {
      async listObjectives(filter, page: PageRequest): Promise<Paged<ObjectiveRecord>> {
        const rows = await client<(ObjectiveRow & { total: string })[]>`
          select id::text, title, type, period, area_key, status, external_page_id, created_at,
                 document_success::text, document_success_read_at,
                 count(*) over () as total
          from objective
          where true
            ${filter.period === undefined ? client`` : client`and period = ${filter.period}`}
            ${filter.areaKey === undefined ? client`` : client`and area_key = ${filter.areaKey}`}
            ${filter.status === undefined ? client`` : client`and status = ${filter.status}`}
          order by period desc, created_at, id
          limit ${page.limit} offset ${page.offset}`;
        return {
          items: rows.map(toObjective),
          total: rows[0] === undefined ? 0 : Number(rows[0].total),
        };
      },

      async getObjective(id: string): Promise<ObjectiveRecord | undefined> {
        const rows = await client<ObjectiveRow[]>`
          select id::text, title, type, period, area_key, status, external_page_id, created_at,
                 document_success::text, document_success_read_at
          from objective where id = ${id}::uuid`;
        const row = rows[0];
        return row === undefined ? undefined : toObjective(row);
      },

      async createObjective(input): Promise<ObjectiveRecord> {
        const rows = await client<ObjectiveRow[]>`
          insert into objective (title, type, period, area_key, status, external_page_id)
          values (${input.title}, ${input.type}, ${input.period}, ${input.areaKey},
                  ${input.status}, ${input.externalPageId ?? null})
          returning id::text, title, type, period, area_key, status, external_page_id, created_at,
                 document_success::text, document_success_read_at`;
        const row = rows[0];
        if (row === undefined) throw new Error('the objective insert returned no row');
        return toObjective(row);
      },

      async updateObjective(id, input): Promise<ObjectiveRecord | undefined> {
        const rows = await client<ObjectiveRow[]>`
          update objective set
            title = coalesce(${input.title ?? null}, title),
            status = coalesce(${input.status ?? null}, status),
            type = coalesce(${input.type ?? null}, type),
            period = coalesce(${input.period ?? null}, period),
            external_page_id = case when ${input.externalPageId === undefined}
                                then external_page_id else ${input.externalPageId ?? null} end,
            -- A figure read from another page is not this one's (ADR-0042): a
            -- relink clears it, and the next pass reads the new page's.
            document_success = case when ${input.externalPageId === undefined}
                                then document_success else null end,
            document_success_read_at = case when ${input.externalPageId === undefined}
                                then document_success_read_at else null end
          where id = ${id}::uuid
          returning id::text, title, type, period, area_key, status, external_page_id, created_at,
                 document_success::text, document_success_read_at`;
        const row = rows[0];
        return row === undefined ? undefined : toObjective(row);
      },

      async keyResults(objectiveIds: readonly string[]): Promise<readonly KeyResultRecord[]> {
        if (objectiveIds.length === 0) return [];
        const rows = await client<KeyResultRow[]>`
          select ${keyResultColumns}
          from key_result k
          where k.objective_id = any(${objectiveIds as string[]}::uuid[])
          order by k.created_at, k.id`;
        return rows.map(toKeyResult);
      },

      async getKeyResult(id: string): Promise<KeyResultRecord | undefined> {
        const rows = await client<KeyResultRow[]>`
          select ${keyResultColumns} from key_result k where k.id = ${id}::uuid`;
        const row = rows[0];
        return row === undefined ? undefined : toKeyResult(row);
      },

      async createKeyResult(objectiveId, input): Promise<KeyResultRecord> {
        const id = await client.begin(async (tx: Tx) => {
          const rows = await tx<{ id: string }[]>`
            insert into key_result (objective_id, statement, sub_objective, target, unit,
                                    progress_self)
            values (${objectiveId}::uuid, ${input.statement}, ${input.subObjective ?? null},
                    ${input.target}, ${input.unit}, ${input.progressSelf})
            returning id::text`;
          const created = rows[0];
          if (created === undefined) throw new Error('the key result insert returned no row');
          for (const initiativeId of input.servedBy) {
            await tx`
              insert into key_result_served_by (key_result_id, initiative_id)
              values (${created.id}::uuid, ${initiativeId}::uuid)`;
          }
          return created.id;
        });

        const rows = await client<KeyResultRow[]>`
          select ${keyResultColumns} from key_result k where k.id = ${id}::uuid`;
        const row = rows[0];
        if (row === undefined) throw new Error('the key result vanished between insert and read');
        return toKeyResult(row);
      },

      async addServedBy(keyResultId: string, initiativeId: string): Promise<boolean> {
        const rows = await client<{ id: string }[]>`
          select id::text from key_result where id = ${keyResultId}::uuid`;
        if (rows[0] === undefined) return false;
        await client`
          insert into key_result_served_by (key_result_id, initiative_id)
          values (${keyResultId}::uuid, ${initiativeId}::uuid)
          on conflict do nothing`;
        return true;
      },

      async updateKeyResult(id, input): Promise<KeyResultRecord | undefined> {
        const updated = await client.begin(async (tx: Tx) => {
          const rows = await tx<{ id: string }[]>`
            update key_result set
              statement = coalesce(${input.statement ?? null}, statement),
              sub_objective = case when ${input.subObjective !== undefined}
                                   then ${input.subObjective ?? null}::text else sub_objective end,
              target = coalesce(${input.target ?? null}, target),
              unit = coalesce(${input.unit ?? null}, unit),
              progress_self = coalesce(${input.progressSelf ?? null}, progress_self)
            where id = ${id}::uuid
            returning id::text`;
          if (rows[0] === undefined) return false;

          if (input.servedBy !== undefined) {
            await tx`delete from key_result_served_by where key_result_id = ${id}::uuid`;
            for (const initiativeId of input.servedBy) {
              await tx`
                insert into key_result_served_by (key_result_id, initiative_id)
                values (${id}::uuid, ${initiativeId}::uuid)`;
            }
          }
          return true;
        });

        if (!updated) return undefined;
        const rows = await client<KeyResultRow[]>`
          select ${keyResultColumns} from key_result k where k.id = ${id}::uuid`;
        const row = rows[0];
        return row === undefined ? undefined : toKeyResult(row);
      },

      async addMeasurement(keyResultId, value, observedAt, note): Promise<void> {
        await client`
          insert into key_result_measurement (key_result_id, observed_at, value, note)
          values (${keyResultId}::uuid, ${stamp(observedAt)}::timestamptz, ${value},
                  ${note ?? null})`;
      },

      async measurements(keyResultId: string): Promise<readonly MeasurementRecord[]> {
        const rows = await client<
          { observed_at: Date | string; value: number; note: string | null }[]
        >`
          select observed_at, value, note from key_result_measurement
          where key_result_id = ${keyResultId}::uuid
          order by observed_at`;
        return rows.map((row) => ({
          keyResultId,
          observedAt: required(row.observed_at, 'key_result_measurement.observed_at'),
          value: row.value,
          note: row.note,
        }));
      },
    },

    lanes: {
      async takeaways(filter, page: PageRequest): Promise<Paged<TakeawayRecord>> {
        const rows = await client<(TakeawayRow & { total: string })[]>`
          select id::text, kind, external_page_id, area_key, promoted_to::text, observed_at,
                 count(*) over () as total
          from takeaway
          where true
            ${filter.kind === undefined ? client`` : client`and kind = ${filter.kind}`}
            ${
              filter.promoted === undefined
                ? client``
                : filter.promoted
                  ? client`and promoted_to is not null`
                  : client`and promoted_to is null`
            }
          order by observed_at desc, id
          limit ${page.limit} offset ${page.offset}`;
        return {
          items: rows.map(toTakeaway),
          total: rows[0] === undefined ? 0 : Number(rows[0].total),
        };
      },

      async getTakeaway(id: string): Promise<TakeawayRecord | undefined> {
        const rows = await client<TakeawayRow[]>`
          select id::text, kind, external_page_id, area_key, promoted_to::text, observed_at
          from takeaway where id = ${id}::uuid`;
        const row = rows[0];
        return row === undefined ? undefined : toTakeaway(row);
      },

      async promoteTakeaway(id, input) {
        // One transaction, and the takeaway's row lock is what a second promotion
        // waits on: it then finds `promoted_to` set and is refused.
        return client.begin(async (tx: Tx) => {
          const rows = await tx<{ promoted_to: string | null }[]>`
            select promoted_to::text from takeaway where id = ${id}::uuid for update`;
          const takeaway = rows[0];
          if (takeaway === undefined) return undefined;
          if (takeaway.promoted_to !== null)
            return { ok: false as const, refusal: 'already_promoted' as const };

          const inserted = await tx<{ id: string }[]>`
            insert into initiative
              (title, area_key, status, value, time_criticality, risk, size, origin)
            values (${input.title}, ${input.areaKey}, 'inbox', ${input.value},
                    ${input.timeCriticality}, ${input.risk}, ${input.size}, 'created_in_prisme')
            returning id::text`;
          const initiativeId = (inserted[0] as { id: string }).id;

          // The link is prisme's; the takeaway itself is the document tool's and
          // is not touched (docs/11-ownership.md §7).
          await tx`
            update takeaway set promoted_to = ${initiativeId}::uuid where id = ${id}::uuid`;
          return { ok: true as const, initiativeId };
        });
      },

      async rituals(): Promise<readonly RitualRecord[]> {
        const rows = await client<RitualRow[]>`
          select ${ritualColumns(client)} from ritual r order by r.area_key, r.name`;
        return rows.map(toRitual);
      },

      async getRitual(id: string): Promise<RitualRecord | undefined> {
        const rows = await client<RitualRow[]>`
          select ${ritualColumns(client)} from ritual r where r.id = ${id}::uuid`;
        const row = rows[0];
        return row === undefined ? undefined : toRitual(row);
      },

      async createRitual(input): Promise<RitualWriteOutcome> {
        return refusable(() =>
          client.begin(async (tx: Tx): Promise<RitualWriteOutcome> => {
            const inserted = await tx<{ id: string }[]>`
            insert into ritual (name, area_key, cadence, target_adherence_pct, external_page_id,
                                fulfilled_by_review)
            values (${input.name}, ${input.areaKey}, ${input.cadence}, ${input.targetAdherencePct},
                    ${input.externalPageId ?? null}, ${input.fulfilledByReview ?? false})
            returning id::text`;
            const id = inserted[0]?.id;
            if (id === undefined) throw new Error('the ritual insert returned no row');
            return writtenRitual(tx, id, input.externalTaskId, input.at);
          }),
        );
      },

      async updateRitual(id, input): Promise<RitualWriteOutcome> {
        return refusable(() =>
          client.begin(async (tx: Tx): Promise<RitualWriteOutcome> => {
            const updated = await tx<{ id: string }[]>`
            update ritual set
              name = coalesce(${input.name ?? null}, name),
              cadence = coalesce(${input.cadence ?? null}, cadence),
              target_adherence_pct = coalesce(${input.targetAdherencePct ?? null}, target_adherence_pct),
              external_page_id = case when ${input.externalPageId === undefined}
                                  then external_page_id else ${input.externalPageId ?? null} end,
              fulfilled_by_review = coalesce(${input.fulfilledByReview ?? null}, fulfilled_by_review)
            where id = ${id}::uuid
            returning id::text`;
            if (updated[0] === undefined) return { ok: false, refusal: 'not_found' };
            return writtenRitual(tx, id, input.externalTaskId, input.at);
          }),
        );
      },

      async taskHolders(externalIds): Promise<readonly TaskHolder[]> {
        if (externalIds.length === 0) return [];
        const rows = await client<
          { external_id: string; prisme_kind: string; prisme_id: string }[]
        >`
          select external_id, prisme_kind, prisme_id
          from entity_external_ref
          where kind = 'task' and external_id = any(${externalIds as string[]}::text[])
          order by external_id`;
        return rows.map((row) => ({
          externalId: row.external_id,
          prismeKind: row.prisme_kind,
          prismeId: row.prisme_id,
        }));
      },

      async adherence(ritualIds, from, to): Promise<readonly AdherenceRecord[]> {
        if (ritualIds.length === 0) return [];
        const rows = await client<
          {
            ritual_id: string;
            period_start: string;
            opportunities: number;
            completions: number;
          }[]
        >`
          select ritual_id::text,
                 to_char(period_start, 'YYYY-MM-DD') as period_start,
                 opportunities, completions
          from ritual_adherence
          where ritual_id = any(${ritualIds as string[]}::uuid[])
            ${from === undefined ? client`` : client`and period_start >= ${from}::date`}
            ${to === undefined ? client`` : client`and period_start <= ${to}::date`}
          order by ritual_id, period_start`;
        return rows.map((row) => ({
          ritualId: row.ritual_id,
          periodStart: row.period_start,
          opportunities: row.opportunities,
          completions: row.completions,
        }));
      },

      async recordAdherence(record: AdherenceRecord): Promise<void> {
        await client`
          insert into ritual_adherence (ritual_id, period_start, opportunities, completions)
          values (${record.ritualId}::uuid, ${record.periodStart}::date, ${record.opportunities},
                  ${record.completions})
          on conflict (ritual_id, period_start) do update set
            opportunities = excluded.opportunities,
            completions = excluded.completions`;
      },

      async writeAdherence(ritualId, periods): Promise<void> {
        if (periods.length === 0) return;
        await client`
          insert into ritual_adherence (ritual_id, period_start, opportunities, completions)
          select ${ritualId}::uuid, period_start, opportunities, completions
          from unnest(
            cast(${periods.map((period) => period.periodStart)}::text[] as date[]),
            ${periods.map((period) => period.opportunities)}::integer[],
            ${periods.map((period) => period.completions)}::integer[]
          ) as given (period_start, opportunities, completions)
          on conflict (ritual_id, period_start) do update set
            opportunities = excluded.opportunities,
            completions = excluded.completions`;
      },
    },

    ops: {
      async reviews(cadence, page: PageRequest): Promise<Paged<ReviewRecord>> {
        const rows = await client<(ReviewRow & { total: string })[]>`
          select id::text, cadence, started_at, completed_at, checklist::text, decisions,
                 capacity_snapshot::text, external_page_id, count(*) over () as total
          from review_session
          where true ${cadence === undefined ? client`` : client`and cadence = ${cadence}`}
          order by started_at desc, id
          limit ${page.limit} offset ${page.offset}`;
        return {
          items: rows.map(toReview),
          total: rows[0] === undefined ? 0 : Number(rows[0].total),
        };
      },

      async getReview(id: string): Promise<ReviewRecord | undefined> {
        const rows = await client<ReviewRow[]>`
          select id::text, cadence, started_at, completed_at, checklist::text, decisions,
                 capacity_snapshot::text, external_page_id
          from review_session where id = ${id}::uuid`;
        const row = rows[0];
        return row === undefined ? undefined : toReview(row);
      },

      async lastClosedReviewAt(): Promise<Date | undefined> {
        const rows = await client<{ at: Date | string | null }[]>`
          select max(completed_at) as at from review_session`;
        return instant(rows[0]?.at ?? null) ?? undefined;
      },

      async openReview(cadence: string, startedAt: Date): Promise<ReviewRecord> {
        const rows = await client<ReviewRow[]>`
          insert into review_session (cadence, started_at)
          values (${cadence}, ${stamp(startedAt)}::timestamptz)
          returning id::text, cadence, started_at, completed_at, checklist::text, decisions,
                    capacity_snapshot::text, external_page_id`;
        const row = rows[0];
        if (row === undefined) throw new Error('the review insert returned no row');
        return toReview(row);
      },

      async updateReview(id, input): Promise<ReviewRecord | undefined> {
        const rows = await client<ReviewRow[]>`
          update review_session set
            checklist = coalesce(${
              input.checklist === undefined ? null : JSON.stringify(input.checklist)
            }::jsonb, checklist) || ${
              input.mergeChecklist === undefined ? '{}' : JSON.stringify(input.mergeChecklist)
            }::jsonb,
            decisions = case when ${input.appendDecision === undefined}
                          then coalesce(${(input.decisions ?? null) as string[] | null}::text[], decisions)
                          else array_append(
                                 coalesce(${(input.decisions ?? null) as string[] | null}::text[], decisions),
                                 ${input.appendDecision ?? null}::text)
                        end,
            capacity_snapshot = coalesce(${
              input.capacitySnapshot === undefined ? null : JSON.stringify(input.capacitySnapshot)
            }::jsonb, capacity_snapshot),
            external_page_id = case when ${input.externalPageId === undefined}
                                then external_page_id else ${input.externalPageId ?? null} end,
            completed_at = coalesce(${stamp(input.completedAt)}::timestamptz, completed_at)
          where id = ${id}::uuid
          returning id::text, cadence, started_at, completed_at, checklist::text, decisions,
                    capacity_snapshot::text, external_page_id`;
        const row = rows[0];
        return row === undefined ? undefined : toReview(row);
      },

      async reviewClosings(cadence: string): Promise<readonly Date[]> {
        const rows = await client<{ completed_at: Date | string }[]>`
          select completed_at from review_session
          where cadence = ${cadence} and completed_at is not null
          order by completed_at`;
        return rows.map((row) => required(row.completed_at, 'review_session.completed_at'));
      },

      async discardOpenReview(id: string): Promise<ReviewRecord | undefined> {
        const rows = await client<ReviewRow[]>`
          delete from review_session
          where id = ${id}::uuid and completed_at is null
          returning id::text, cadence, started_at, completed_at, checklist::text, decisions,
                    capacity_snapshot::text, external_page_id`;
        const row = rows[0];
        return row === undefined ? undefined : toReview(row);
      },

      async events(filter, page: PageRequest): Promise<Paged<EventRecord>> {
        const rows = await client<(EventRow & { total: string })[]>`
          select id::text, kind, entity_kind, entity_id, field, before::text, after::text, actor,
                 occurred_at, count(*) over () as total
          from event_log
          where true
            ${filter.kind === undefined ? client`` : client`and kind = ${filter.kind}`}
            ${
              filter.entityKind === undefined
                ? client``
                : client`and entity_kind = ${filter.entityKind}`
            }
            ${filter.entityId === undefined ? client`` : client`and entity_id = ${filter.entityId}`}
            ${
              filter.from === undefined
                ? client``
                : client`and occurred_at >= ${stamp(filter.from)}::timestamptz`
            }
            ${
              filter.to === undefined
                ? client``
                : client`and occurred_at <= ${stamp(filter.to)}::timestamptz`
            }
          order by occurred_at desc, id desc
          limit ${page.limit} offset ${page.offset}`;
        return {
          items: rows.map((row) => ({
            id: row.id,
            kind: row.kind,
            entityKind: row.entity_kind,
            entityId: row.entity_id,
            field: row.field,
            before: json<unknown>(row.before, null),
            after: json<unknown>(row.after, null),
            actor: row.actor,
            occurredAt: required(row.occurred_at, 'event_log.occurred_at'),
          })),
          total: rows[0] === undefined ? 0 : Number(rows[0].total),
        };
      },

      async appendEvent(input: AppendEventInput): Promise<void> {
        await client`
          insert into event_log
            (kind, entity_kind, entity_id, field, before, after, actor, occurred_at)
          values (${input.kind}, ${input.entityKind}, ${input.entityId}, ${input.field ?? null},
                  ${JSON.stringify(input.before ?? null)}::jsonb,
                  ${JSON.stringify(input.after ?? null)}::jsonb,
                  ${input.actor}, ${stamp(input.occurredAt)}::timestamptz)`;
      },

      async adoption(bound, page: PageRequest): Promise<Paged<AdoptionRecord>> {
        const rows = await client<(AdoptionRow & { total: string })[]>`
          select l.prisme_id, l.external_kind, l.external_id, l.match_rule, l.confidence,
                 l.decided_by, l.decided_at,
                 (r.external_id is not null) as bound,
                 count(*) over () as total
          from entity_link l
          left join entity_external_ref r
            on r.prisme_id = l.prisme_id
           and r.kind = l.external_kind
           and r.external_id = l.external_id
          where true
            ${
              bound === undefined
                ? client``
                : bound
                  ? client`and r.external_id is not null`
                  : client`and r.external_id is null`
            }
          order by l.decided_at desc, l.prisme_id, l.external_id
          limit ${page.limit} offset ${page.offset}`;
        return {
          items: rows.map(toAdoption),
          total: rows[0] === undefined ? 0 : Number(rows[0].total),
        };
      },

      /**
       * Merge: the link, and — for a page linked to a ritual — the ritual's
       * process page, in one transaction.
       *
       * A ritual's one reference to the document tool is `external_page_id`,
       * and nothing else binds it: the reconciler binds task links to
       * initiatives only. So the link was recorded and the ritual kept no page,
       * which left the declared-duration tier nothing to read. Setting it here
       * is prisme writing its own field; the page itself is never written
       * (ADR-0016). A ritual that already names another page is refused, by
       * `ritualPageLink`, before anything is inserted.
       */
      async decideAdoption(input): Promise<DecideOutcome> {
        return client.begin(async (tx: Tx) => {
          if (input.externalKind === 'page') {
            // By text, because `prismeId` names any kind of entity and not
            // every identifier a caller sends is a uuid.
            const rituals = await tx<{ external_page_id: string | null }[]>`
              select external_page_id from ritual where id::text = ${input.prismeId}
              for update`;
            const ritual = rituals[0];
            if (ritual !== undefined) {
              const held = ritual.external_page_id;
              const link = ritualPageLink(
                held === null || held.trim() === '' ? undefined : docIdKey(held),
                docIdKey(input.externalId),
              );
              if (link === 'other_page') {
                return { ok: false as const, refusal: 'ritual_has_other_page' as const };
              }
              if (link === 'attach') {
                await tx`
                  update ritual set external_page_id = ${input.externalId}
                  where id::text = ${input.prismeId}`;
              }
            }
          }

          if (input.externalKind === 'task') {
            // A task linked to a ritual becomes the recurring task it is
            // measured from (S2). Bound here and now: the reconciler binds
            // initiatives' anchors and nothing else, so a link left for it
            // would be a decision no pass ever honoured.
            const rituals = await tx<
              { id: string; external_task_id: string | null; fulfilled_by_review: boolean }[]
            >`
              select ${ritualColumns(tx)} from ritual r where r.id::text = ${input.prismeId}
              for update of r`;
            const ritual = rituals[0];
            if (ritual?.fulfilled_by_review === true) {
              // One source per series (S3): its review already measures it.
              return { ok: false as const, refusal: 'ritual_fulfilled_by_review' as const };
            }
            if (ritual !== undefined) {
              const link = ritualTaskLink(ritual.external_task_id ?? undefined, input.externalId);
              if (link === 'other_task') {
                return { ok: false as const, refusal: 'ritual_has_other_task' as const };
              }
              if (link === 'attach') {
                const tied = await tieRitualTask(tx, ritual.id, input.externalId, input.decidedAt);
                if (tied !== 'ok') return { ok: false as const, refusal: tied };
              }
            }
          }

          // `decided_by` is always `human` here: a decision that arrived through
          // an authenticated request is one somebody made. The table's check —
          // "only certainty is automatic" — is what stops an automatic fuzzy
          // match from ever being applied (docs/13-migration.md §3).
          const rows = await tx<AdoptionRow[]>`
            insert into entity_link
              (prisme_id, external_kind, external_id, match_rule, confidence, decided_by,
               decided_at)
            values (${input.prismeId}, ${input.externalKind}, ${input.externalId},
                    ${input.matchRule}, ${input.confidence}, 'human',
                    ${stamp(input.decidedAt)}::timestamptz)
            on conflict (prisme_id, external_kind, external_id) do update set
              match_rule = excluded.match_rule,
              confidence = excluded.confidence,
              decided_by = excluded.decided_by,
              decided_at = excluded.decided_at
            returning prisme_id, external_kind, external_id, match_rule, confidence, decided_by,
                      decided_at,
                      exists (
                        select 1 from entity_external_ref ref
                        where ref.prisme_id = entity_link.prisme_id
                          and ref.kind = entity_link.external_kind
                          and ref.external_id = entity_link.external_id
                      ) as bound`;
          const row = rows[0];
          if (row === undefined) throw new Error('the adoption decision returned no row');
          return { ok: true as const, record: toAdoption(row) };
        });
      },

      /**
       * The queue: the scan's mirror, minus everything already decided.
       *
       * The two `not exists` clauses are the convergence property in SQL. A
       * candidate that has been linked is answered; one that has been ignored
       * was answered by a human who said no, permanently. Neither is a question,
       * and re-asking is how a queue gets abandoned (docs/13-migration.md §4).
       *
       * Only adoptable kinds appear: the scan does not mirror a loose task, and
       * this clause is the second line of defence if it ever did.
       */
      async adoptionQueue(filter, page?: PageRequest): Promise<Paged<AdoptionCandidateRecord>> {
        const rows = await client<(CandidateRow & { total: string })[]>`
          select c.external_kind, c.external_id, c.title, c.area_key, c.proposed_kind, c.reason,
                 c.match_rule, c.confidence, c.proposed_id, c.similarity, c.scanned_at,
                 c.source_role, c.starts_on::text as starts_on, c.ends_on::text as ends_on,
                 count(*) over () as total
          from adoption_candidate c
          where c.proposed_kind = any(${[...ADOPTABLE_KINDS]}::text[])
            and not exists (
              select 1 from entity_link l
              where l.external_kind = c.external_kind and l.external_id = c.external_id
            )
            and not exists (
              select 1 from adoption_ignore g
              where g.external_kind = c.external_kind and g.external_id = c.external_id
            )
            ${filter.areaKey === undefined ? client`` : client`and c.area_key = ${filter.areaKey}`}
            ${filter.kind === undefined ? client`` : client`and c.proposed_kind = ${filter.kind}`}
          order by
            case c.match_rule
              when 'existing_mapping' then 0
              when 'exact_title' then 1
              when 'normalised_title' then 2
              when 'fuzzy_title' then 3
              else 5
            end,
            c.external_id
          ${page === undefined ? client`` : client`limit ${page.limit} offset ${page.offset}`}`;
        return {
          items: rows.map(toCandidate),
          total: rows[0] === undefined ? 0 : Number(rows[0].total),
        };
      },

      /**
       * Adopt: one entity with `origin = 'adopted'`, and the link, in one
       * transaction.
       *
       * **Nothing outward is created, and nothing here could create it.** The
       * entity is inserted with `origin = 'adopted'`, which the planner's guard
       * 2 excludes from ever producing a `create` — and the column is immutable
       * after insert, enforced by a trigger, so it cannot later become one.
       *
       * The reference itself is *not* bound here. The row in `entity_link` is a
       * decided-but-unbound link, which the reconciler turns into an `adopt`
       * action on its next pass (`DesiredAnchor.pendingExternalId`). Binding it
       * from this endpoint would mean the API and the reconciler both writing
       * `entity_external_ref`, and guard 1 is not a race to be won.
       *
       * **What is refused is `adoptRefusal`'s answer** (`@prisme/domain`), the
       * same rule the queue shows on the row. A key result needs an objective
       * and a ritual a cadence and a target, and neither is anywhere in a
       * candidate; both stay open to the merge path, against an entity that
       * already exists. A document-tool page proposed as an initiative — an
       * action takeaway — is *promoted, not copied* (docs/13-migration.md §4):
       * adopting it would make an initiative bound to a `page` link, which the
       * reconciler never binds, so guard 2 would leave it without a task-tool
       * anchor for ever (ADR-0033).
       *
       * **An objectives page becomes an objective** (ADR-0033, amended
       * 2026-09-28), seeded once from the candidate: its title, its area, and
       * its type and period from the store's date column — which must be
       * exactly one calendar year or month, or the rule refused it above. Its
       * `external_page_id` is the page, because the narrative stays there
       * (docs/10-model.md §7). It starts as a `draft` while its period has not
       * started on `input.today`, and `active` once it has
       * (`adoptedObjectiveStatus`). An objective has no `origin`: the
       * reconciler reads no objective, so nothing outward is ever planned for
       * one, adopted or not.
       */
      async adoptCandidate(input) {
        return client.begin(async (tx) => {
          const candidates = await tx<CandidateRow[]>`
            select external_kind, external_id, title, area_key, proposed_kind, reason,
                   match_rule, confidence, proposed_id, similarity, scanned_at,
                   source_role, starts_on::text as starts_on, ends_on::text as ends_on
            from adoption_candidate
            where external_kind = ${input.externalKind} and external_id = ${input.externalId}
            for update`;
          const candidate = candidates[0];
          if (candidate === undefined) return undefined;
          // The lock serialises two clicks; this is what the second one finds. The
          // queue hides a linked object, so only a repeat gets here (guard 1).
          const taken = await tx<{ one: number }[]>`
            select 1 as one from entity_external_ref
            where kind = ${candidate.external_kind} and external_id = ${candidate.external_id}
            union all
            select 1 from entity_link
            where external_kind = ${candidate.external_kind} and external_id = ${candidate.external_id}`;
          if (taken.length > 0) return { ok: false, refusal: 'already_linked' };
          const refusal = adoptRefusal(toCandidate(candidate));
          if (refusal !== undefined) return { ok: false, refusal };
          const period = objectivePeriodOf(candidate.starts_on, candidate.ends_on);

          let prismeId: string;
          if (candidate.proposed_kind === 'initiative') {
            // The four estimates are NOT NULL and an initiative without them
            // cannot be scored at all. The middle of the scale is the least
            // wrong placeholder, and `inbox` is where it gets replaced — the
            // same reasoning as the intent channel's capture.
            const inserted = await tx<{ id: string }[]>`
              insert into initiative
                (title, area_key, status, value, time_criticality, risk, size, origin, estimated)
              values (${candidate.title}, ${candidate.area_key}, 'inbox',
                      ${ADOPT_ESTIMATE}, ${ADOPT_ESTIMATE}, ${ADOPT_ESTIMATE}, ${ADOPT_ESTIMATE},
                      'adopted', false)
              returning id::text`;
            prismeId = (inserted[0] as { id: string }).id;
          } else if (candidate.proposed_kind === 'project') {
            const inserted = await tx<{ id: string }[]>`
              insert into project (name, area_key, status, origin)
              values (${candidate.title}, ${candidate.area_key}, 'active', 'adopted')
              returning id::text`;
            prismeId = (inserted[0] as { id: string }).id;
          } else if (candidate.proposed_kind === 'objective' && period !== undefined) {
            const inserted = await tx<{ id: string }[]>`
              insert into objective (title, type, period, area_key, status, external_page_id)
              values (${candidate.title}, ${period.type}, ${period.period}, ${candidate.area_key},
                      ${adoptedObjectiveStatus(period.type, period.period, input.today)},
                      ${candidate.external_kind === 'page' ? candidate.external_id : null})
              returning id::text`;
            prismeId = (inserted[0] as { id: string }).id;
          } else {
            // Unreachable while the rule and these branches agree; a kind the
            // rule lets through with no branch here is refused, not guessed at.
            return { ok: false, refusal: 'not_adoptable' };
          }

          // The decision is a human one by definition — it arrived through an
          // authenticated request — so `certain` is not required of it, and the
          // table's `only_certainty_is_automatic` check is satisfied by
          // `decided_by = 'human'`.
          const links = await tx<AdoptionRow[]>`
            insert into entity_link
              (prisme_id, external_kind, external_id, match_rule, confidence, decided_by, decided_at)
            values (${prismeId}, ${candidate.external_kind}, ${candidate.external_id},
                    ${candidate.match_rule ?? 'manual'}, ${candidate.confidence ?? 'manual'},
                    'human', ${stamp(input.decidedAt)}::timestamptz)
            returning prisme_id, external_kind, external_id, match_rule, confidence, decided_by,
                      decided_at, false as bound`;

          return {
            ok: true,
            prismeId,
            kind: candidate.proposed_kind,
            record: toAdoption(links[0] as AdoptionRow),
          };
        });
      },

      /**
       * Ignore, permanently.
       *
       * `on conflict do nothing` rather than an update: the row is append-only
       * and a trigger refuses the update anyway, so the only sane response to
       * ignoring something twice is to leave the first decision — and its
       * timestamp — exactly as it was.
       */
      async ignoreCandidate(input) {
        const candidates = await client<CandidateRow[]>`
          select external_kind, external_id, title, area_key, proposed_kind, reason,
                 match_rule, confidence, proposed_id, similarity, scanned_at,
                 source_role, starts_on::text as starts_on, ends_on::text as ends_on
          from adoption_candidate
          where external_kind = ${input.externalKind} and external_id = ${input.externalId}`;
        const candidate = candidates[0];
        if (candidate === undefined) return undefined;

        await client`
          insert into adoption_ignore (external_kind, external_id, reason, decided_by, decided_at)
          values (${input.externalKind}, ${input.externalId}, ${input.reason ?? null},
                  'human', ${stamp(input.decidedAt)}::timestamptz)
          on conflict (external_kind, external_id) do nothing`;

        return toCandidate(candidate);
      },

      /**
       * Ignore a set of ended candidates, all or nothing.
       *
       * The service chose the set with the queue's own predicate. The `where`
       * clause here does not choose anything — it can only drop a row, and a
       * dropped row rolls the whole transaction back — so it is a second lock
       * on the one property that matters: **nothing that has not ended is
       * ignored in bulk**, even if a rescan re-dated a row between the read and
       * this write. `on conflict do nothing`, as for a single ignore: a row
       * ignored meanwhile keeps its first decision, and makes this one stale.
       */
      async ignoreEndedCandidates(input) {
        if (input.candidates.length === 0) return { ok: true, ignored: 0 };
        const kinds = input.candidates.map((candidate) => candidate.externalKind);
        const ids = input.candidates.map((candidate) => candidate.externalId);
        const decidedAt = stamp(input.decidedAt);

        try {
          return await client.begin(async (tx) => {
            const ignored = await tx<{ external_kind: string; external_id: string }[]>`
              insert into adoption_ignore
                (external_kind, external_id, reason, decided_by, decided_at)
              select c.external_kind, c.external_id, ${input.reason}, 'human',
                     ${decidedAt}::timestamptz
              from unnest(${kinds}::text[], ${ids}::text[]) as k(external_kind, external_id)
              join adoption_candidate c
                on c.external_kind = k.external_kind and c.external_id = k.external_id
              where c.proposed_kind = any(${[...ADOPTABLE_KINDS]}::text[])
                and c.ends_on < ${input.endedBefore}::date
                and not exists (
                  select 1 from entity_link l
                  where l.external_kind = c.external_kind and l.external_id = c.external_id
                )
              on conflict (external_kind, external_id) do nothing
              returning external_kind, external_id`;
            if (ignored.length !== input.candidates.length) throw STALE_SELECTION;

            const after = JSON.stringify({ ignored: true, reason: input.reason });
            await tx`
              insert into event_log
                (kind, entity_kind, entity_id, field, before, after, actor, occurred_at)
              select 'adoption_decision', k.external_kind, k.external_id, 'ignore',
                     'null'::jsonb, ${after}::jsonb, ${input.actor}, ${decidedAt}::timestamptz
              from unnest(${kinds}::text[], ${ids}::text[]) as k(external_kind, external_id)`;

            return { ok: true as const, ignored: ignored.length };
          });
        } catch (error) {
          if (error === STALE_SELECTION) return { ok: false };
          throw error;
        }
      },

      async conflicts(resolution, page: PageRequest): Promise<Paged<ConflictRecord>> {
        const rows = await client<(ConflictRow & { total: string })[]>`
          select id::text, entity_id, field, prisme_value, external_value, detected_at,
                 resolution, actor, count(*) over () as total
          from sync_conflict
          where true ${resolution === undefined ? client`` : client`and resolution = ${resolution}`}
          order by detected_at desc, id desc
          limit ${page.limit} offset ${page.offset}`;
        return {
          items: rows.map(toConflict),
          total: rows[0] === undefined ? 0 : Number(rows[0].total),
        };
      },

      async resolveConflict(id: string, resolution: string): Promise<ConflictRecord | undefined> {
        const rows = await client<ConflictRow[]>`
          update sync_conflict set resolution = ${resolution}, actor = 'human'
          where id = ${id}::bigint
          returning id::text, entity_id, field, prisme_value, external_value, detected_at,
                    resolution, actor`;
        const row = rows[0];
        return row === undefined ? undefined : toConflict(row);
      },

      async syncState(): Promise<SyncStateRecord> {
        const cursor = await client<
          {
            task_tool_token: string | null;
            doc_watermark: Date | string | null;
            last_full_pass_at: Date | string | null;
            updated_at: Date | string | null;
          }[]
        >`
          select task_tool_token, doc_watermark, last_full_pass_at, updated_at
          from sync_cursor where id = 'singleton'`;

        const conflicts = await client<{ count: string }[]>`
          select count(*) as count from sync_conflict where resolution = 'unresolved'`;

        // Written by every apply pass; null columns mean it was not refused.
        const runs = await client<
          {
            last_refusal: 'create_threshold' | 'write_freeze' | null;
            last_refusal_creates: number | null;
            last_drift_at: Date | string | null;
          }[]
        >`
          select last_refusal, last_refusal_creates, last_drift_at
          from sync_run_state where id = 'singleton'`;
        const run = runs[0];
        const refusedAt = instant(run?.last_drift_at);

        const row = cursor[0];
        return {
          hasTaskToolCursor: row?.task_tool_token != null,
          documentWatermark: instant(row?.doc_watermark),
          lastFullPassAt: instant(row?.last_full_pass_at),
          updatedAt: instant(row?.updated_at),
          unresolvedConflicts: Number(conflicts[0]?.count ?? 0),
          lastRefusal:
            run?.last_refusal == null || refusedAt === null
              ? null
              : {
                  kind: run.last_refusal,
                  creates: run.last_refusal_creates ?? 0,
                  at: refusedAt,
                },
        };
      },
    },

    audit: {
      async writes(filter, page: PageRequest): Promise<Paged<ExternalWriteRecord>> {
        // The entity's *current* title, read beside the row rather than stored
        // in it: an update or a move sends no title, and the row names the
        // entity by id so that it outlives it. A deleted entity reads `null`.
        const rows = await client<(ExternalWriteRow & { total: string })[]>`
          with titled as (
            select w.*,
                   coalesce(
                     (select i.title from initiative i
                       where w.entity_kind = 'initiative' and i.id::text = w.entity_id),
                     (select p.name from project p
                       where w.entity_kind = 'project' and p.id::text = w.entity_id),
                     (select c.title from capture c
                       where w.entity_kind = 'capture' and c.id::text = w.entity_id)
                   ) as entity_title
            from external_write w
          )
          select id::text, occurred_at, tool, operation, origin, run_id, entity_kind, entity_id,
                 entity_title, external_id, request::text, outcome, failure, error, duration_ms,
                 count(*) over () as total
          from titled
          where true
            ${
              filter.tools === undefined || filter.tools.length === 0
                ? client``
                : client`and tool = any (${filter.tools as string[]}::text[])`
            }
            ${
              filter.operations === undefined || filter.operations.length === 0
                ? client``
                : client`and operation = any (${filter.operations as string[]}::text[])`
            }
            ${filter.outcome === undefined ? client`` : client`and outcome = ${filter.outcome}`}
            ${filter.origin === undefined ? client`` : client`and origin = ${filter.origin}`}
            ${filter.entityId === undefined ? client`` : client`and entity_id = ${filter.entityId}`}
            ${
              filter.from === undefined
                ? client``
                : client`and occurred_at >= ${stamp(filter.from)}::timestamptz`
            }
            ${
              filter.to === undefined
                ? client``
                : client`and occurred_at < ${stamp(filter.to)}::timestamptz`
            }
            ${
              filter.search === undefined
                ? client``
                : client`and (position(lower(${filter.search}) in lower(request::text)) > 0
                         or position(lower(${filter.search}) in lower(coalesce(external_id, ''))) > 0
                         or position(lower(${filter.search}) in lower(coalesce(entity_title, ''))) > 0)`
            }
          order by occurred_at desc, id desc
          limit ${page.limit} offset ${page.offset}`;
        return {
          items: rows.map(toExternalWrite),
          total: rows[0] === undefined ? 0 : Number(rows[0].total),
        };
      },

      async retention(): Promise<AuditRetentionRecord> {
        const setting = await client<
          { retention_days: number; updated_at: Date | string }[]
        >`select retention_days, updated_at from audit_setting where id = 'singleton'`;
        const stats = await client<{ records: string; oldest_at: Date | string | null }[]>`
          select count(*) as records, min(occurred_at) as oldest_at from external_write`;
        const chosen = setting[0];
        return {
          retentionDays: chosen?.retention_days ?? null,
          updatedAt: instant(chosen?.updated_at),
          records: Number(stats[0]?.records ?? 0),
          oldestAt: instant(stats[0]?.oldest_at),
        };
      },

      async setRetention(days: number, at: Date): Promise<void> {
        await client`
          insert into audit_setting (id, retention_days, updated_at)
          values ('singleton', ${days}, ${stamp(at)}::timestamptz)
          on conflict (id) do update set
            retention_days = excluded.retention_days,
            updated_at = excluded.updated_at`;
      },
    },

    selection: {
      async limits(): Promise<SelectionSettingRecord> {
        const rows = await client<
          { max_now: number; max_now_per_area: number; updated_at: Date | string }[]
        >`select max_now, max_now_per_area, updated_at from selection_setting where id = 'singleton'`;
        const chosen = rows[0];
        return {
          limits:
            chosen === undefined
              ? null
              : { maxNow: chosen.max_now, maxNowPerArea: chosen.max_now_per_area },
          updatedAt: instant(chosen?.updated_at),
        };
      },

      async setLimits(limits, at): Promise<void> {
        await client`
          insert into selection_setting (id, max_now, max_now_per_area, updated_at)
          values ('singleton', ${limits.maxNow}, ${limits.maxNowPerArea}, ${stamp(at)}::timestamptz)
          on conflict (id) do update set
            max_now = excluded.max_now,
            max_now_per_area = excluded.max_now_per_area,
            updated_at = excluded.updated_at`;
      },
    },

    signalsLabel: {
      async get(): Promise<SignalsLabelRecord> {
        const rows = await client<
          { label: string; area_key: string; updated_at: Date | string }[]
        >`select label, area_key, updated_at from signals_label_setting where id = 'singleton'`;
        const chosen = rows[0];
        return {
          chosen: chosen === undefined ? null : { label: chosen.label, areaKey: chosen.area_key },
          updatedAt: instant(chosen?.updated_at),
        };
      },

      async set(chosen, at): Promise<void> {
        await client`
          insert into signals_label_setting (id, label, area_key, updated_at)
          values ('singleton', ${chosen.label}, ${chosen.areaKey}, ${stamp(at)}::timestamptz)
          on conflict (id) do update set
            label = excluded.label,
            area_key = excluded.area_key,
            updated_at = excluded.updated_at`;
      },

      async clear(): Promise<void> {
        await client`delete from signals_label_setting where id = 'singleton'`;
      },
    },
  };

  // --- row shapes and their mappings ---------------------------------------
  // Declared after the returned object so the reads above stay the first thing
  // in the file; function declarations hoist, and these are all plumbing.

  interface ExternalWriteRow {
    id: string;
    occurred_at: Date | string;
    tool: ExternalWriteRecord['tool'];
    operation: ExternalWriteRecord['operation'];
    origin: ExternalWriteRecord['origin'];
    run_id: string;
    entity_kind: string | null;
    entity_id: string | null;
    entity_title: string | null;
    external_id: string | null;
    request: unknown;
    outcome: ExternalWriteRecord['outcome'];
    failure: string | null;
    error: string | null;
    duration_ms: number;
  }

  function toExternalWrite(row: ExternalWriteRow): ExternalWriteRecord {
    return {
      id: row.id,
      occurredAt: required(row.occurred_at, 'external_write.occurred_at'),
      tool: row.tool,
      operation: row.operation,
      origin: row.origin,
      runId: row.run_id,
      entityKind: row.entity_kind,
      entityId: row.entity_id,
      entityTitle: row.entity_title,
      externalId: row.external_id,
      request: json<Record<string, unknown>>(row.request, {}),
      outcome: row.outcome,
      failure: row.failure,
      error: row.error,
      durationMs: row.duration_ms,
    };
  }

  interface ScoreRow {
    initiative_id: string;
    method_id: string;
    method_version: number;
    score: number;
    factors: unknown;
    explain: string;
    computed_at: Date | string;
  }

  function toScore(row: ScoreRow): ScoreRecord {
    return {
      initiativeId: row.initiative_id,
      methodId: row.method_id,
      methodVersion: row.method_version,
      score: row.score,
      factors: json<Record<string, number>>(row.factors, {}),
      explain: row.explain,
      computedAt: required(row.computed_at, 'initiative_score.computed_at'),
    };
  }

  interface TaskRow {
    external_id: string;
    external_parent_id: string | null;
    is_anchor: boolean;
    completed: boolean;
    completed_at: Date | string | null;
    recorded_minutes: number | null;
    due: string | null;
    priority: string | null;
    observed_at: Date | string;
  }

  interface ObjectiveRow {
    id: string;
    title: string;
    type: 'annual' | 'monthly';
    period: string;
    area_key: string;
    status: string;
    external_page_id: string | null;
    created_at: Date | string;
    document_success: string | null;
    document_success_read_at: Date | string | null;
  }

  function toObjective(row: ObjectiveRow): ObjectiveRecord {
    return {
      id: row.id,
      title: row.title,
      type: row.type,
      period: row.period,
      areaKey: row.area_key,
      status: row.status,
      externalPageId: row.external_page_id,
      createdAt: required(row.created_at, 'objective.created_at'),
      documentSuccess: row.document_success === null ? null : Number(row.document_success),
      documentSuccessReadAt: instant(row.document_success_read_at),
    };
  }

  interface KeyResultRow {
    id: string;
    objective_id: string;
    statement: string;
    sub_objective: string | null;
    target: number;
    unit: string;
    progress_self: number;
    external_anchor_id: string | null;
    served_by: string[] | null;
    measurement_count: string;
    task_total: string;
    task_done: string;
    created_at: Date | string;
  }

  function toKeyResult(row: KeyResultRow): KeyResultRecord {
    return {
      id: row.id,
      objectiveId: row.objective_id,
      statement: row.statement,
      subObjective: row.sub_objective,
      target: row.target,
      unit: row.unit,
      progressSelf: row.progress_self,
      externalAnchorId: row.external_anchor_id,
      servedBy: row.served_by ?? [],
      measurementCount: Number(row.measurement_count),
      taskTotal: Number(row.task_total),
      taskDone: Number(row.task_done),
      createdAt: required(row.created_at, 'key_result.created_at'),
    };
  }

  interface TakeawayRow {
    id: string;
    kind: 'principle' | 'action';
    external_page_id: string;
    area_key: string | null;
    promoted_to: string | null;
    observed_at: Date | string;
  }

  function toTakeaway(row: TakeawayRow): TakeawayRecord {
    return {
      id: row.id,
      kind: row.kind,
      externalPageId: row.external_page_id,
      areaKey: row.area_key,
      promotedTo: row.promoted_to,
      observedAt: required(row.observed_at, 'takeaway.observed_at'),
    };
  }

  interface RitualRow {
    id: string;
    name: string;
    area_key: string;
    cadence: RitualCadence;
    target_adherence_pct: number;
    external_page_id: string | null;
    external_task_id: string | null;
    fulfilled_by_review: boolean;
  }

  /**
   * A ritual's columns, with the task it is measured from. A subquery rather
   * than a join: `tieRitualTask` keeps one binding per ritual, and a join would
   * repeat the ritual for every row if that ever stopped being true.
   */
  function ritualColumns(sql: Sql | Tx) {
    return sql`
      r.id::text as id, r.name, r.area_key, r.cadence, r.target_adherence_pct,
      r.external_page_id, r.fulfilled_by_review,
      (select ref.external_id from entity_external_ref ref
        where ref.prisme_id = r.id::text and ref.prisme_kind = 'ritual' and ref.kind = 'task'
        order by ref.external_id limit 1) as external_task_id`;
  }

  /** After a ritual write: tie the task when one was named, then read the ritual back. */
  async function writtenRitual(
    tx: Tx,
    id: string,
    externalTaskId: string | null | undefined,
    at: Date,
  ): Promise<RitualWriteOutcome> {
    if (externalTaskId !== undefined) {
      const tied = await tieRitualTask(tx, id, externalTaskId, at);
      if (tied !== 'ok') {
        // Rolls back the ritual's own change too: one write, one answer.
        throw new RitualRefusal(tied);
      }
    }
    const rows = await tx<
      RitualRow[]
    >`select ${ritualColumns(tx)} from ritual r where r.id = ${id}::uuid`;
    const row = rows[0];
    if (row === undefined) throw new Error('the ritual just written could not be read back');
    return { ok: true, record: toRitual(row) };
  }

  function toRitual(row: RitualRow): RitualRecord {
    return {
      id: row.id,
      name: row.name,
      areaKey: row.area_key,
      cadence: row.cadence,
      targetAdherencePct: row.target_adherence_pct,
      externalPageId: row.external_page_id,
      externalTaskId: row.external_task_id,
      fulfilledByReview: row.fulfilled_by_review,
    };
  }

  interface ReviewRow {
    id: string;
    cadence: string;
    started_at: Date | string;
    completed_at: Date | string | null;
    checklist: unknown;
    decisions: string[];
    capacity_snapshot: unknown;
    external_page_id: string | null;
  }

  function toReview(row: ReviewRow): ReviewRecord {
    return {
      id: row.id,
      cadence: row.cadence,
      startedAt: required(row.started_at, 'review_session.started_at'),
      completedAt: instant(row.completed_at),
      checklist: json<Record<string, boolean>>(row.checklist, {}),
      decisions: row.decisions,
      capacitySnapshot: json<Record<string, number>>(row.capacity_snapshot, {}),
      externalPageId: row.external_page_id,
    };
  }

  interface EventRow {
    id: string;
    kind: string;
    entity_kind: string;
    entity_id: string;
    field: string | null;
    before: unknown;
    after: unknown;
    actor: 'human' | 'agent' | 'sync';
    occurred_at: Date | string;
  }

  interface CandidateRow {
    external_kind: string;
    external_id: string;
    title: string;
    area_key: string | null;
    proposed_kind: string;
    reason: string;
    match_rule: string | null;
    confidence: string | null;
    proposed_id: string | null;
    similarity: string | number | null;
    scanned_at: Date | string;
    source_role: string | null;
    // Selected as `::text`: a `date` read as a JS Date lands on a local midnight.
    starts_on: string | null;
    ends_on: string | null;
  }

  interface AdoptionRow {
    prisme_id: string;
    external_kind: string;
    external_id: string;
    match_rule: string;
    confidence: string;
    decided_by: 'auto' | 'human';
    decided_at: Date | string;
    bound: boolean;
  }

  function toAdoption(row: AdoptionRow): AdoptionRecord {
    return {
      prismeId: row.prisme_id,
      externalKind: row.external_kind,
      externalId: row.external_id,
      matchRule: row.match_rule,
      confidence: row.confidence,
      decidedBy: row.decided_by,
      decidedAt: required(row.decided_at, 'entity_link.decided_at'),
      bound: row.bound,
    };
  }

  /**
   * A candidate row.
   *
   * `similarity` is `numeric`, which the driver hands back as a **string** —
   * `Number(null)` is 0, so the null check comes first or every unscored
   * candidate reports a perfect 0.000 similarity it never had.
   */
  function toCandidate(row: CandidateRow): AdoptionCandidateRecord {
    return {
      externalKind: row.external_kind,
      externalId: row.external_id,
      title: row.title,
      areaKey: row.area_key,
      proposedKind: row.proposed_kind,
      reason: row.reason,
      matchRule: row.match_rule,
      confidence: row.confidence,
      proposedId: row.proposed_id,
      similarity: row.similarity === null ? null : Number(row.similarity),
      scannedAt: required(row.scanned_at, 'adoption_candidate.scanned_at'),
      sourceRole: row.source_role,
      startsOn: row.starts_on,
      endsOn: row.ends_on,
    };
  }

  interface ConflictRow {
    id: string;
    entity_id: string;
    field: string;
    prisme_value: string | null;
    external_value: string | null;
    detected_at: Date | string;
    resolution: 'prisme_wins' | 'external_wins' | 'unresolved';
    actor: 'sync' | 'human';
  }

  function toConflict(row: ConflictRow): ConflictRecord {
    return {
      id: row.id,
      entityId: row.entity_id,
      field: row.field,
      prismeValue: row.prisme_value,
      externalValue: row.external_value,
      detectedAt: required(row.detected_at, 'sync_conflict.detected_at'),
      resolution: row.resolution,
      actor: row.actor,
    };
  }
}
