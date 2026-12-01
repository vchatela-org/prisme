'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { apiFetch } from './api';
import { failureCopy, type ApiFailure } from './api-result';
import {
  adoptionCandidateSchema,
  FIBONACCI,
  INITIATIVE_STATUSES,
  initiativeSchema,
  type InitiativeStatus,
} from './contracts';

/**
 * Every write the daily surfaces can make, in one place.
 *
 * ## Why server actions rather than fetch from the browser
 *
 * The API is reached with the caller's forwarded assertion, and the middleware
 * that verifies it also refuses a cross-site state change. A server action
 * keeps both properties: the request is a same-origin POST to this
 * application, it passes through the middleware, and the call upstream is made
 * from the server with the header it verified. A `fetch` from the browser
 * straight to the API would need the API's origin in `connect-src`, which is
 * exactly the exfiltration channel the content security policy closes.
 *
 * ## The arguments are parsed here too
 *
 * A server action is a public endpoint — the boundary is the action's
 * arguments, not the form that called it. So each one re-parses what it is
 * given before it builds a request, and none of them spreads a caller's object
 * into a body: every field is named (`apps/api/CLAUDE.md` non-negotiable 2).
 *
 * ## What they return
 *
 * A result, never an exception. Each surface shows the failure in place —
 * beside the row that failed — because an optimistic update that has to be
 * rolled back needs somewhere to say why, and a thrown error in an action is a
 * whole-page error boundary.
 */

export interface ActionSuccess {
  readonly ok: true;
  readonly message: string;
}

export interface ActionFailure {
  readonly ok: false;
  readonly title: string;
  readonly description: string;
}

export type ActionResult = ActionSuccess | ActionFailure;

function failed(failure: ApiFailure, what: string): ActionFailure {
  const copy = failureCopy(failure, what);
  return { ok: false, title: copy.title, description: copy.description };
}

/** The screens that show an initiative, so a change is visible on all of them. */
function revalidateInitiative(id: string): void {
  revalidatePath('/');
  revalidatePath('/backlog');
  revalidatePath('/inbox');
  revalidatePath(`/initiative/${id}`);
}

const estimatesSchema = z.object({
  id: z.string().min(1).max(200),
  value: z.literal(FIBONACCI).optional(),
  timeCriticality: z.literal(FIBONACCI).optional(),
  risk: z.literal(FIBONACCI).optional(),
  size: z.literal(FIBONACCI).optional(),
});

export type EstimatesInput = z.infer<typeof estimatesSchema>;

/**
 * Re-estimate an initiative.
 *
 * This writes the four inputs and **nothing else**. The score that follows is
 * the API's to compute: it recomputes the ranking per request from the active
 * method, and this application has never held a scoring formula
 * (`apps/web/CLAUDE.md` non-negotiable 1, ADR-0006).
 */
export async function saveEstimates(input: EstimatesInput): Promise<ActionResult> {
  const parsed = estimatesSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      title: 'That estimate is not on the scale',
      description: 'Value, time criticality, risk and size are 1, 2, 3, 5, 8 or 13.',
    };
  }

  const { id, ...estimates } = parsed.data;
  const body: Record<string, number> = {};
  if (estimates.value !== undefined) body['value'] = estimates.value;
  if (estimates.timeCriticality !== undefined) body['timeCriticality'] = estimates.timeCriticality;
  if (estimates.risk !== undefined) body['risk'] = estimates.risk;
  if (estimates.size !== undefined) body['size'] = estimates.size;

  if (Object.keys(body).length === 0) return { ok: true, message: 'Nothing changed.' };

  const result = await apiFetch({
    path: `/initiatives/${encodeURIComponent(id)}`,
    method: 'PATCH',
    body,
    schema: initiativeSchema,
  });

  if (!result.ok) return failed(result, 'this initiative');

  revalidateInitiative(id);
  return { ok: true, message: 'Re-scored.' };
}

const datesSchema = z.object({
  id: z.string().min(1).max(200),
  deadline: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
  earliestStart: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
});

export type DatesInput = z.infer<typeof datesSchema>;

/**
 * Re-date an initiative — its deadline or its earliest start, and nothing else.
 *
 * A deadline is a hard external constraint and it moves: something slips, a
 * supplier moves a date, a decision is taken. This is prisme's own field
 * (docs/11-ownership.md), so editing it here is a write to prisme, not to the
 * task tool — the anchor is updated by the reconciler on its next pass. `null`
 * clears it. There is still no `due` date: that belongs to the task tool and a
 * field for it would be prisme quietly taking ownership (ADR-0003).
 *
 * The schedule is recomputed by the API from the new dates; nothing is computed
 * here (`apps/web/CLAUDE.md` non-negotiable 1).
 */
export async function saveDates(input: DatesInput): Promise<ActionResult> {
  const parsed = datesSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      title: 'That is not a date',
      description: 'A date is written as YYYY-MM-DD, or cleared.',
    };
  }

  const body: Record<string, string | null> = {};
  if (parsed.data.deadline !== undefined) body['deadline'] = parsed.data.deadline;
  if (parsed.data.earliestStart !== undefined) body['earliestStart'] = parsed.data.earliestStart;

  if (Object.keys(body).length === 0) return { ok: true, message: 'Nothing changed.' };

  const result = await apiFetch({
    path: `/initiatives/${encodeURIComponent(parsed.data.id)}`,
    method: 'PATCH',
    body,
    schema: initiativeSchema,
  });

  if (!result.ok) return failed(result, 'this initiative');

  revalidateInitiative(parsed.data.id);
  // A deadline moves a marker and an earliest start moves the plan; the
  // timeline shows both.
  revalidatePath('/timeline');
  return { ok: true, message: 'Dates saved.' };
}

const transitionSchema = z.object({
  id: z.string().min(1).max(200),
  to: z.enum(INITIATIVE_STATUSES),
  reason: z.string().min(1).max(500).optional(),
});

/**
 * Move an initiative to another status.
 *
 * The guardrails in `./guardrails.ts` have already been shown to the reader by
 * the time this is called, and none of them stops the call: they warn and
 * explain, because a refusal gets worked around and then the model stops
 * describing reality. The one thing this insists on is the reason for a drop,
 * which the API requires too — an unexplained drop is indistinguishable from a
 * deletion six months later.
 */
export async function transitionInitiative(input: {
  id: string;
  to: InitiativeStatus;
  reason?: string;
}): Promise<ActionResult> {
  const parsed = transitionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      title: 'That is not a status',
      description: 'An initiative moves between the eight statuses in the model.',
    };
  }

  if (parsed.data.to === 'dropped' && parsed.data.reason === undefined) {
    return {
      ok: false,
      title: 'A drop needs a reason',
      description: 'Say in one line what changed. It goes in the event log beside the transition.',
    };
  }

  const body: { to: InitiativeStatus; reason?: string } = { to: parsed.data.to };
  if (parsed.data.reason !== undefined) body.reason = parsed.data.reason;

  const result = await apiFetch({
    path: `/initiatives/${encodeURIComponent(parsed.data.id)}/status`,
    method: 'POST',
    body,
    schema: initiativeSchema,
  });

  if (!result.ok) return failed(result, 'this initiative');

  revalidateInitiative(parsed.data.id);
  return { ok: true, message: `Moved to ${parsed.data.to}.` };
}

/**
 * Move several initiatives at once — the review's bulk step.
 *
 * Sequential rather than parallel, and it reports **what actually happened**
 * rather than the first failure: a bulk action that stops halfway and says
 * "failed" leaves a reader with no idea which six of their eight moved. The
 * event log records each transition separately either way.
 */
export async function transitionMany(
  ids: readonly string[],
  to: InitiativeStatus,
  reason?: string,
): Promise<ActionResult> {
  const moved: string[] = [];
  let firstFailure: ActionFailure | undefined;

  for (const id of ids) {
    const result = await transitionInitiative(
      reason === undefined ? { id, to } : { id, to, reason },
    );
    if (result.ok) moved.push(id);
    else firstFailure ??= result;
  }

  if (firstFailure !== undefined) {
    return {
      ok: false,
      title: `${String(moved.length)} of ${String(ids.length)} moved`,
      description: `${firstFailure.title}: ${firstFailure.description}`,
    };
  }

  return { ok: true, message: `${String(moved.length)} moved to ${to}.` };
}

/**
 * Re-score everything, and append the result to history.
 *
 * The weekly review's *re-score what changed* step. Reading a list never writes
 * a score — a page view is not a decision — so this is the deliberate act that
 * does, with the method and version that produced each number (ADR-0006).
 */
export async function rescoreAll(): Promise<ActionResult> {
  const result = await apiFetch({
    path: '/initiatives/rescore',
    method: 'POST',
    body: {},
    schema: z.object({ scored: z.number().int(), changed: z.number().int() }),
  });

  if (!result.ok) return failed(result, 'the ranking');

  revalidatePath('/');
  revalidatePath('/backlog');
  return {
    ok: true,
    message: `${String(result.data.scored)} scored, ${String(result.data.changed)} changed.`,
  };
}

const syncRunSchema = z.object({
  mode: z.enum(['plan', 'apply']),
  ran: z.boolean(),
  full: z.boolean(),
  counts: z.record(z.string(), z.number().int()),
  applied: z.number().int().nullable(),
  conflicts: z.number().int().nullable(),
  refused: z.string().nullable(),
  failures: z.number().int(),
  drift: z.number().int(),
  // `report` is the rendered plan and carries real titles. It is deliberately
  // not read here: nothing on these screens needs it, and a value nobody reads
  // cannot end up in a log line or a screenshot.
});

/**
 * Force a reconciliation pass — **in `plan` mode, always**.
 *
 * `apply` is the first outward write, and it is gated by a checklist a human
 * works through once (`docs/13-migration.md` §5 step 8, `STATUS.md`). A button
 * on the daily screen that could trigger it would make that gate decorative,
 * so this one reads both tools and reports the diff. The write freeze is
 * deployment configuration either way; the API would refuse an `apply` while it
 * holds, and that refusal is surfaced rather than swallowed.
 */
export async function forceSync(): Promise<ActionResult> {
  const result = await apiFetch({
    path: '/sync',
    method: 'POST',
    body: { mode: 'plan', full: false },
    schema: syncRunSchema,
  });

  if (!result.ok) return failed(result, 'a sync pass');

  revalidatePath('/');

  if (!result.data.ran) {
    return { ok: true, message: 'Another pass was already running; this one was skipped.' };
  }
  if (result.data.refused !== null) {
    return { ok: true, message: `The plan was refused: ${result.data.refused}` };
  }

  const changes = Object.values(result.data.counts).reduce((total, count) => total + count, 0);
  return {
    ok: true,
    message:
      changes === 0
        ? 'Read both tools. Nothing would change.'
        : `Read both tools. ${String(changes)} changes are pending, and nothing was written.`,
  };
}

const dependenciesSchema = z.object({
  id: z.string().min(1).max(200),
  dependsOn: z.array(z.string().min(1).max(200)).max(200),
});

/**
 * Replace what an initiative waits on.
 *
 * A cycle is refused by the API (422) with the path in its message; that
 * message is not shown here (`lib/api.ts` rule 3), so the refusal is named in
 * words instead — a cycle is the only thing that answer means for this call.
 */
export async function saveDependencies(input: {
  id: string;
  dependsOn: readonly string[];
}): Promise<ActionResult> {
  const parsed = dependenciesSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, title: 'Not saved', description: 'That set of dependencies is not valid.' };
  }
  if (parsed.data.dependsOn.includes(parsed.data.id)) {
    return { ok: false, title: 'Not saved', description: 'An initiative cannot wait on itself.' };
  }

  const result = await apiFetch({
    path: `/initiatives/${encodeURIComponent(parsed.data.id)}/dependencies`,
    method: 'PUT',
    body: { dependsOn: parsed.data.dependsOn },
    schema: initiativeSchema,
  });
  if (!result.ok) {
    if (result.status === 422) {
      return {
        ok: false,
        title: 'That would make a loop',
        description:
          'One of these already waits, directly or not, on this initiative. Remove it, or remove the dependency on the other side first.',
      };
    }
    return failed(result, 'this initiative');
  }

  revalidateInitiative(parsed.data.id);
  revalidatePath('/timeline');
  return {
    ok: true,
    message:
      parsed.data.dependsOn.length === 0
        ? 'It waits on nothing now.'
        : `It waits on ${String(parsed.data.dependsOn.length)}; the timeline is replanned.`,
  };
}

const conflictSchema = z.object({
  id: z.string().regex(/^\d+$/),
  resolution: z.enum(['prisme_wins', 'external_wins']),
});

/** Record who was right about a conflicting field. Moves no value. */
export async function resolveConflict(input: {
  id: string;
  resolution: 'prisme_wins' | 'external_wins';
}): Promise<ActionResult> {
  const parsed = conflictSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, title: 'Not resolved', description: 'That is not a conflict.' };
  }
  const result = await apiFetch({
    path: `/conflicts/${parsed.data.id}/resolve`,
    method: 'POST',
    body: { resolution: parsed.data.resolution },
    schema: z.object({ id: z.string() }).loose(),
  });
  if (!result.ok) return failed(result, 'this conflict');
  revalidatePath('/review', 'layout');
  return {
    ok: true,
    message:
      parsed.data.resolution === 'prisme_wins'
        ? 'prisme’s value stands; it was already written back.'
        : 'Now change the field on the initiative, so prisme writes the right value.',
  };
}

const adoptionScanSchema = z.object({
  ran: z.boolean(),
  queued: z.number().int(),
  certain: z.number().int(),
  scannedAt: z.string(),
});

/**
 * Re-read both tools into the adoption queue.
 *
 * It ran only as `prisme-sync adopt --plan` until now, so a task labelled in the
 * task tool, or an area mapping added in Settings, changed nothing here until
 * somebody ran a Job (G9). The daily full pass runs it too; this is for *now*.
 * It writes prisme's own tables and nothing outward.
 */
export async function rescanAdoption(): Promise<ActionResult> {
  const result = await apiFetch({
    path: '/adoption/scan',
    method: 'POST',
    body: {},
    schema: adoptionScanSchema,
  });
  if (!result.ok) return failed(result, 'the adoption scan');

  revalidatePath('/adoption');
  revalidatePath('/inbox');
  if (!result.data.ran) {
    return { ok: true, message: 'A sync pass was running; try again in a minute.' };
  }
  return {
    ok: true,
    message: `Read both tools. ${String(result.data.queued)} candidates in the queue.`,
  };
}

const promoteSchema = z.object({
  id: z.string().min(1).max(200),
  title: z.string().min(1).max(500),
  areaKey: z.string().min(1).max(64),
  value: z.literal(FIBONACCI),
  timeCriticality: z.literal(FIBONACCI),
  risk: z.literal(FIBONACCI),
  size: z.literal(FIBONACCI),
});

export type PromoteInput = z.infer<typeof promoteSchema>;

/**
 * Promote an action takeaway into an initiative.
 *
 * The title is **written**, not copied: the takeaway's text belongs to the
 * document tool and prisme never holds it (docs/11-ownership.md), which is why
 * this form has an empty title box rather than a pre-filled one. The new
 * initiative lands in the inbox and the takeaway is not modified.
 *
 * A principle is never promotable — it is not a backlog candidate
 * (docs/10-model.md §8) — and the inbox does not offer the action for one.
 */
export async function promoteTakeaway(input: PromoteInput): Promise<ActionResult> {
  const parsed = promoteSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      title: 'That cannot be promoted yet',
      description:
        'A promoted takeaway needs a title phrased as a result, an area, and the four estimates.',
    };
  }

  const result = await apiFetch({
    path: `/takeaways/${encodeURIComponent(parsed.data.id)}/promote`,
    method: 'POST',
    body: {
      title: parsed.data.title,
      areaKey: parsed.data.areaKey,
      value: parsed.data.value,
      timeCriticality: parsed.data.timeCriticality,
      risk: parsed.data.risk,
      size: parsed.data.size,
    },
    schema: initiativeSchema,
  });

  if (!result.ok) return failed(result, 'this takeaway');

  revalidatePath('/inbox');
  revalidatePath('/backlog');
  return { ok: true, message: 'Promoted into the inbox as an initiative.' };
}

/**
 * The adoption queue's three decisions (W12).
 *
 * Every one of them is `plan`-adjacent in the sense that matters: **none writes
 * anything outward**. Adopting creates a prisme entity with `origin = adopted`
 * and a link; merging binds an external object to an entity that already
 * exists; ignoring records that a human said no. The external tools are not
 * touched by any of the three, which is the whole reason adoption is safe to do
 * at speed (docs/13-migration.md §1).
 *
 * The queue is the one surface where a wrong click is expensive, so each action
 * names its fields explicitly and re-parses them. A spread here would be a way
 * to adopt an object under a title it does not have.
 */

const candidateSchema = z.object({
  externalKind: z.enum(['page', 'project', 'section', 'task']),
  externalId: z.string().min(1).max(200),
});

function revalidateAdoption(): void {
  revalidatePath('/adoption');
  revalidatePath('/backlog');
  revalidatePath('/inbox');
}

/**
 * Adopt: a linked prisme entity, and nothing outward.
 *
 * The body carries only the candidate's identity. Title, area and kind — and
 * an objective's type and period, read off its dates — come from the scan's
 * mirror on the API side. A caller cannot supply them, which is the shape of
 * every accidental duplicate this workstream exists to prevent.
 */
export async function adoptCandidate(input: {
  externalKind: string;
  externalId: string;
}): Promise<ActionResult> {
  const parsed = candidateSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      title: 'That is not a candidate',
      description: 'An adoption needs the external object’s kind and its identifier.',
    };
  }

  const result = await apiFetch({
    path: '/adoption/adopt',
    method: 'POST',
    body: { externalKind: parsed.data.externalKind, externalId: parsed.data.externalId },
    schema: z.object({ prismeId: z.string(), bound: z.boolean() }),
  });

  if (!result.ok) {
    // The row offered Adopt, so a refusal means it moved since the page was
    // drawn — a rescan re-classified it. Redrawn, the row says why.
    if (result.status === 400) revalidateAdoption();
    return failed(result, 'this candidate');
  }

  revalidateAdoption();
  return { ok: true, message: 'Adopted. Nothing was created in either tool.' };
}

const mergeSchema = candidateSchema.extend({
  prismeId: z.string().min(1).max(200),
  matchRule: z.enum([
    'existing_mapping',
    'exact_title',
    'normalised_title',
    'fuzzy_title',
    'manual',
  ]),
  confidence: z.enum(['certain', 'high', 'medium', 'low', 'manual']),
});

/**
 * Merge: bind this external object to an entity prisme already has.
 *
 * This is what accepting a proposal does. The confidence recorded is the
 * rule's, not `certain` — the decision is a human one either way, and
 * overstating how it was reached would make the ledger useless for working out,
 * later, which links to re-examine.
 *
 * A page linked to a ritual becomes its process page, and a task linked to one
 * the recurring task it is measured from (S2), so Rituals is redrawn too. The
 * API refuses (409) a ritual that already names another page or task, or a task
 * something else holds; those are the only things a 409 means for this call, so
 * they are worded here, by what was linked.
 */
export async function mergeCandidate(input: {
  externalKind: string;
  externalId: string;
  prismeId: string;
  matchRule: string;
  confidence: string;
}): Promise<ActionResult> {
  const parsed = mergeSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      title: 'That merge is not complete',
      description:
        'A merge needs the external object, the prisme entity, and how they were matched.',
    };
  }

  const result = await apiFetch({
    path: '/adoption/decisions',
    method: 'POST',
    body: {
      prismeId: parsed.data.prismeId,
      externalKind: parsed.data.externalKind,
      externalId: parsed.data.externalId,
      matchRule: parsed.data.matchRule,
      confidence: parsed.data.confidence,
    },
    schema: z.object({ prismeId: z.string(), bound: z.boolean() }),
  });

  if (!result.ok) {
    if (result.status === 409 && parsed.data.externalKind === 'task') {
      return {
        ok: false,
        title: 'That task cannot measure this ritual',
        description:
          'Linking a task to a ritual makes it the recurring task the ritual is measured from, and either this ritual already has a different one or the task belongs to something else in prisme. If this task is the right one, change the ritual’s task on Rituals instead. If not, ignore this row.',
      };
    }
    if (result.status === 409) {
      return {
        ok: false,
        title: 'That ritual has another page',
        description:
          'Linking a page to a ritual makes it the ritual’s process page, and this ritual already names a different one. If this page is the right one, clear or change it on Rituals, then Link again. If not, ignore this row.',
      };
    }
    return failed(result, 'this candidate');
  }

  revalidateAdoption();
  revalidatePath('/rituals');
  return { ok: true, message: 'Linked to the entity prisme already had.' };
}

const ignoreSchema = candidateSchema.extend({
  reason: z.string().min(1).max(500).optional(),
});

/**
 * Ignore, permanently.
 *
 * There is no undo, and the copy says so before the click rather than after it
 * — see `IgnoreButton`. An ignored object stays adoptable by its external
 * identifier; ignoring keeps it out of the queue, not out of existence, and
 * that is what lets the queue converge (docs/13-migration.md §4).
 */
export async function ignoreCandidate(input: {
  externalKind: string;
  externalId: string;
  reason?: string;
}): Promise<ActionResult> {
  const parsed = ignoreSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      title: 'That is not a candidate',
      description: 'An ignore needs the external object’s kind and its identifier.',
    };
  }

  const result = await apiFetch({
    path: '/adoption/ignore',
    method: 'POST',
    body: {
      externalKind: parsed.data.externalKind,
      externalId: parsed.data.externalId,
      ...(parsed.data.reason === undefined ? {} : { reason: parsed.data.reason }),
    },
    schema: adoptionCandidateSchema,
  });

  if (!result.ok) return failed(result, 'this candidate');

  revalidateAdoption();
  return { ok: true, message: 'Ignored. It will not come back.' };
}

const ignoreEndedSchema = z.object({
  source: z
    .string()
    .regex(/^[a-z_]{1,40}$/)
    .optional(),
  areaKey: z
    .string()
    .regex(/^(_none|[a-z0-9][a-z0-9_-]{0,63})$/)
    .optional(),
  expected: z.object({
    count: z.number().int().min(1),
    digest: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  }),
});

/**
 * Ignore every ended entry the *Ended* filter showed, permanently.
 *
 * The request names **no candidate**: the API computes the set from the
 * filters, with the queue's own *Ended* rule, so nothing still running can be
 * swept in. What it sends back is what the page showed — the count and the
 * API's digest of those rows — and a set that has moved since (a rescan, a
 * decision in another tab, the date turning over) is refused with a 409 and
 * nothing ignored. The page is then redrawn with the new count.
 */
export async function ignoreEndedCandidates(input: {
  source?: string | undefined;
  areaKey?: string | undefined;
  expected: { count: number; digest: string };
}): Promise<ActionResult> {
  const parsed = ignoreEndedSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      title: 'Nothing to ignore',
      description: 'This needs the filters in force and the ended entries the page showed.',
    };
  }

  const result = await apiFetch({
    path: '/adoption/ignore-ended',
    method: 'POST',
    body: {
      ...(parsed.data.source === undefined ? {} : { source: parsed.data.source }),
      ...(parsed.data.areaKey === undefined ? {} : { areaKey: parsed.data.areaKey }),
      expected: { count: parsed.data.expected.count, digest: parsed.data.expected.digest },
    },
    schema: z.object({ ignored: z.number().int(), today: z.string() }),
  });

  if (!result.ok) {
    revalidateAdoption();
    if (result.status === 409) {
      return {
        ok: false,
        title: 'The queue changed',
        description:
          'The ended entries are no longer the ones this page showed — a rescan or another decision moved them. Nothing was ignored. Check the new count and confirm again.',
      };
    }
    return failed(result, 'the ended entries');
  }

  revalidateAdoption();
  const { ignored } = result.data;
  return {
    ok: true,
    message:
      ignored === 1
        ? 'Ignored 1 ended entry. It will not come back.'
        : `Ignored ${String(ignored)} ended entries. They will not come back.`,
  };
}

const conversionSchema = z.object({
  id: z.string().min(1).max(200),
  objectiveId: z.string().min(1).max(200),
  statement: z.string().trim().min(1).max(500),
  target: z.number().finite(),
  unit: z.string().trim().min(1).max(50),
});

export type ConversionInput = z.infer<typeof conversionSchema>;

/** What the API answers: enough to know it happened and where the key result went. */
const conversionResultSchema = z.object({
  keyResult: z.object({ id: z.string(), objectiveId: z.string() }),
  initiative: initiativeSchema,
  anchorMoved: z.boolean(),
});

/**
 * Convert an initiative into a key result of an objective
 * (docs/19-how-it-works.md S1).
 *
 * The API does all of it in one transaction — the key result, the task moving
 * to it, the initiative dropped with a reason — and refuses with a `409` that
 * says why when it cannot. Nothing is written to the task tool by this call.
 */
export async function convertToKeyResult(input: ConversionInput): Promise<ActionResult> {
  const parsed = conversionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      title: 'That key result is incomplete',
      description: 'Choose an objective, and give the key result a statement, a number and a unit.',
    };
  }

  const { id, objectiveId, statement, target, unit } = parsed.data;
  const result = await apiFetch({
    path: `/initiatives/${encodeURIComponent(id)}/convert-to-key-result`,
    method: 'POST',
    body: { objectiveId, statement, target, unit },
    schema: conversionResultSchema,
  });

  if (!result.ok) return failed(result, 'this conversion');

  revalidateInitiative(id);
  revalidatePath('/objectives');
  revalidatePath(`/objectives/${objectiveId}`);
  return {
    ok: true,
    message: result.data.anchorMoved
      ? 'Its task now belongs to the key result.'
      : 'It had no task, so nothing moved.',
  };
}
