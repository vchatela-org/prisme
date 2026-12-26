import type { CreationIntent, PageTemplates, SearchMatch } from './contracts';

/**
 * Every decision the creation screens make, as pure functions.
 *
 * The same rule as `focus-view.ts`, `timeline-view.ts` and `review-wizard.ts`:
 * nothing here computes a score, a date or a similarity — those come from the
 * API — and everything here is about what a *reader* should be shown and
 * offered. Extracted so it can be tested without a browser, which is the only
 * way these branches get exercised at all.
 */

// ---------------------------------------------------------------------------
// ADR-0011's three states
// ---------------------------------------------------------------------------

export type PageState = 'absent' | 'present' | 'requested' | 'unknown';

/**
 * Which of the page button's states an entity is in.
 *
 * ADR-0011 gives three — no page, page exists, page exists elsewhere — and
 * says the button's state is "derived from `external_page_id`, so it is always
 * accurate without extra bookkeeping". W15 adds a fourth fact the ADR could
 * not have: a page can be **requested and not yet made**, because creating one
 * is no longer synchronous.
 *
 * That is `requested`, and it is not a fourth *choice* — it offers nothing,
 * because the thing to do about it is wait. Rendering it as `absent` would
 * show a *Create page* button that enqueues a second intent every time it is
 * pressed, which is exactly how a person makes four pages for one initiative.
 *
 * `unknown` is the read having failed (`intents` is `null`): nothing is known
 * about a request, so nothing is offered either. Offering **Create page** then
 * could ask for a second page, which is why it is not the same as `absent`.
 */
export function pageStateOf(
  externalPageId: string | null,
  intents: readonly CreationIntent[] | null,
): PageState {
  if (externalPageId !== null) return 'present';
  if (intents === null) return 'unknown';
  const requested = intents.some(
    (intent) => intent.objectKind === 'page' && intent.state !== 'satisfied',
  );
  return requested ? 'requested' : 'absent';
}

// ---------------------------------------------------------------------------
// Which template a new page starts from (ADR-0030)
// ---------------------------------------------------------------------------

/**
 * Whether to show a template choice, and what it starts on.
 *
 * ADR-0030 rule 3, from the screen's side: a kind whose database holds **one**
 * template shows no choice — there is nothing to choose — and one holding
 * **several** proposes them, the database's marked default pre-selected. With
 * several and none marked, nothing is pre-selected, because picking the first
 * would be the screen choosing for somebody; {@link pageChoiceComplete} then
 * holds the form until they do.
 *
 * `null` templates — the read failed, or was not made — shows no choice, and
 * the request goes without one, which asks for the default.
 */
export function templateChoice(templates: PageTemplates | null): {
  readonly show: boolean;
  readonly preselected: string | undefined;
} {
  if (templates === null || templates.state !== 'ready' || templates.templates.length < 2) {
    return { show: false, preselected: undefined };
  }
  const marked = templates.templates.filter((template) => template.isDefault);
  return { show: true, preselected: marked.length === 1 ? marked[0]?.id : undefined };
}

/**
 * Whether a page decision can be sent as it stands.
 *
 * Only one case holds a form back: creating, from a database of several
 * templates with no default, with nothing chosen. Sent anyway it would be a
 * page the converge pass blocks for want of a choice — which the screen asking
 * for it was in a position to make.
 */
export function pageChoiceComplete(
  decision: { readonly mode: string; readonly templateId?: string | undefined },
  templates: PageTemplates | null,
): boolean {
  if (decision.mode !== 'create') return true;
  const choice = templateChoice(templates);
  return !choice.show || choice.preselected !== undefined || decision.templateId !== undefined;
}

/**
 * What asking for a page will do, in one sentence, from what the kind's
 * database holds — or `null` when that could not be read, and the screen says
 * only what it knows.
 *
 * Each blocked state names where it is fixed, and the two that look alike —
 * nothing bound, and bound with no template — say different things, because
 * the fixes differ (ADR-0030 rule 5).
 */
export function pageTemplateHint(templates: PageTemplates | null): string | null {
  if (templates === null) return null;
  switch (templates.state) {
    case 'unbound':
      return 'No Notion database is bound for this kind of page yet, so the request waits until one is — Settings → Notion.';
    case 'no_template':
      return 'This kind’s Notion database holds no template yet, so the request waits until it has one — add one in Notion.';
    case 'unreadable':
      return `This kind’s Notion database could not be read (${templates.failure ?? 'unavailable'}), so the request waits — Settings → Notion says why.`;
    case 'ready': {
      const [only, ...others] = templates.templates;
      return only !== undefined && others.length === 0
        ? `Made on the next pass from its template, “${only.name}”.`
        : 'Made on the next pass from the template you choose.';
    }
  }
}

// ---------------------------------------------------------------------------
// A project's sections
// ---------------------------------------------------------------------------

/**
 * The ordered subtopics, from one text box.
 *
 * A line each, rather than a repeater with add and remove buttons: a person
 * listing the parts of a renovation types six lines in ten seconds and
 * rearranges them by editing text. The repeater is the more obvious control
 * and is slower for the thing it is for.
 *
 * Blank lines are dropped and duplicates are refused rather than deduplicated
 * silently — two sections with one name are two places to put the same work,
 * and prisme cannot tell them apart afterwards because a section's identity
 * here is its position and its name.
 */
export interface SectionParse {
  readonly sections: readonly string[];
  readonly duplicate?: string | undefined;
}

export function parseSections(text: string): SectionParse {
  const sections: string[] = [];
  const seen = new Set<string>();

  for (const line of text.split('\n')) {
    const name = line.trim();
    if (name === '') continue;
    const key = name.toLocaleLowerCase();
    if (seen.has(key)) return { sections, duplicate: name };
    seen.add(key);
    sections.push(name);
  }

  return { sections };
}

// ---------------------------------------------------------------------------
// Reading the creation ledger
// ---------------------------------------------------------------------------

export interface LedgerSummary {
  readonly pending: number;
  readonly failed: number;
  readonly satisfied: number;
}

/**
 * Counts, and the count that is *deliberately absent*.
 *
 * There used to be a fourth: a page intent was counted apart from `pending` as
 * "waiting on a decision", because ADR-0025 had not been accepted and nothing
 * could ever make one. That is no longer true — a page intent now waits on the
 * converge pass exactly as a task intent does — so the separate count is gone
 * rather than kept as a column that reads zero.
 *
 * What it papered over is still real and is stated in the advice instead: a
 * page the pass cannot make is one whose kind this instance has not bound, and
 * the plan says so per intent. This screen cannot tell the two apart, because
 * the blocked reason is computed by the pass rather than stored on the row —
 * so it does not claim to.
 */
export function summariseLedger(intents: readonly CreationIntent[]): LedgerSummary {
  let pending = 0;
  let failed = 0;
  let satisfied = 0;

  for (const intent of intents) {
    if (intent.state === 'satisfied') {
      satisfied += 1;
      continue;
    }
    if (intent.state === 'failed') {
      failed += 1;
      continue;
    }
    pending += 1;
  }

  return { pending, failed, satisfied };
}

/**
 * What a reader should do about one ledger row, in a sentence.
 *
 * The distinction that matters is **retryable versus not**. A failed task
 * creation is worth another go; a page intent is not, and offering a retry
 * button for it would be an invitation to press it forever.
 */
export function ledgerAdvice(intent: CreationIntent): {
  readonly sentence: string;
  readonly retryable: boolean;
} {
  if (intent.state === 'satisfied') {
    return { sentence: 'Made, and linked to the thing that asked for it.', retryable: false };
  }

  if (intent.state === 'failed') {
    return {
      sentence:
        'The last attempt did not work. Retrying sends the same command under the same key, so a write that in fact succeeded binds what it made rather than making a second.',
      retryable: true,
    };
  }

  if (intent.tool === 'document') {
    return {
      sentence:
        'Recorded. The converge pass makes it — on the schedule, or from Sync now — from a template its Notion database holds. While no database is bound for this kind of page, or the bound one holds no template, the plan reports it blocked with that reason rather than guessing (ADR-0028, ADR-0030). Linking an existing page works today.',
      retryable: false,
    };
  }

  if (intent.requires !== null) {
    return {
      sentence: 'Waiting for the thing it belongs to. The next pass takes them in order.',
      retryable: false,
    };
  }

  return { sentence: 'Queued. The next converge pass will make it.', retryable: false };
}

// ---------------------------------------------------------------------------
// Search before create
// ---------------------------------------------------------------------------

/**
 * Where a match leads.
 *
 * `adoptable` always goes to the queue rather than to a deep link, because the
 * decision is the queue's: adopting is one of three choices a human makes
 * there, and jumping past it would be prisme adopting on their behalf.
 */
export function matchHref(match: SearchMatch): string {
  if (match.source === 'adoptable') return '/adoption';
  if (match.prismeId === null) return '/backlog';
  if (match.kind === 'project') return `/backlog?projectId=${encodeURIComponent(match.prismeId)}`;
  if (match.kind === 'capture') return '/create/creations';
  return `/initiative/${encodeURIComponent(match.prismeId)}`;
}

/** `0.87` → `87%`. Displayed, never compared against. */
export function similarityLabel(similarity: number): string {
  return `${String(Math.round(similarity * 100))}%`;
}

/**
 * The line shown above the matches.
 *
 * Deliberately different wording for the two cases. A near-certain match is
 * worth stopping for; a list of loose ones is worth a glance and no more, and
 * phrasing both as a warning is how a person learns to dismiss the warning.
 */
export function searchHeadline(worthReading: boolean, count: number): string {
  if (count === 0) return 'Nothing like this exists yet.';
  if (worthReading) {
    return 'This looks like something that already exists. Read these before creating a second.';
  }
  return `${String(count)} loosely similar ${count === 1 ? 'thing' : 'things'}, in case one is what you meant.`;
}
