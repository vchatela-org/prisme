import { exactForm, normalise } from './normalise.js';
import { fuzzyMatch, FUZZY_THRESHOLD, roundSimilarity } from './similarity.js';
import {
  RULE_CONFIDENCE,
  type Classification,
  type ExternalKind,
  type ExternalObject,
  type MatchTarget,
  type Proposal,
} from './types.js';

/**
 * Identity resolution — docs/13-migration.md §3, in its order.
 *
 * | # | Rule | Confidence | Action |
 * |---|---|---|---|
 * | 1 | Existing external-ID mapping | **certain** | Auto-link |
 * | 2 | Exact title match, same area, both open | high | Propose, pre-selected |
 * | 3 | Normalised title match | medium | Propose, not pre-selected |
 * | 4 | Fuzzy title similarity above threshold | low | Suggest, score visible |
 * | 5 | Anything else | none | Manual |
 *
 * "Each step only considers items the previous one did not resolve" — so this
 * returns the **first** rule that fires and stops. A later, weaker rule can
 * never overwrite an earlier, stronger one, which is why the rules are tried in
 * sequence here rather than scored and sorted.
 *
 * **Only rule 1 auto-applies.** Every other result is a proposal that a human
 * accepts, and `entity_link`'s `only_certainty_is_automatic` constraint is the
 * database's copy of that sentence — if this file ever returned an automatic
 * `high`, the insert would fail rather than the corruption succeed.
 */

export interface ResolveOptions {
  /** Rule 4's floor. Raising it is always safe; lowering it is a decision. */
  readonly fuzzyThreshold: number;
}

export const DEFAULT_RESOLVE_OPTIONS: ResolveOptions = { fuzzyThreshold: FUZZY_THRESHOLD };

/**
 * The targets one object may be matched against.
 *
 * Indexed once per scan rather than per object: a scan compares thousands of
 * external objects against hundreds of unbound entities, and rebuilding the
 * index inside the loop turns a linear pass into a quadratic one on the code
 * path a human is waiting at a terminal for.
 */
export interface TargetIndex {
  readonly all: readonly MatchTarget[];
  readonly byExact: ReadonlyMap<string, readonly MatchTarget[]>;
  readonly byNormalised: ReadonlyMap<string, readonly MatchTarget[]>;
  readonly byId: ReadonlyMap<string, MatchTarget>;
}

function push<K>(index: Map<K, MatchTarget[]>, key: K, target: MatchTarget): void {
  const existing = index.get(key);
  if (existing === undefined) index.set(key, [target]);
  else existing.push(target);
}

export function indexTargets(targets: readonly MatchTarget[]): TargetIndex {
  const byExact = new Map<string, MatchTarget[]>();
  const byNormalised = new Map<string, MatchTarget[]>();
  const byId = new Map<string, MatchTarget>();
  for (const target of targets) {
    push(byExact, exactForm(target.title), target);
    // A title with no letter or digit (only an emoji, say) normalises to the
    // empty string, and every such title would then match every other one.
    const normalised = normalise(target.title);
    if (normalised !== '') push(byNormalised, normalised, target);
    byId.set(target.prismeId, target);
  }
  return { all: targets, byExact, byNormalised, byId };
}

/**
 * Rules 2 and 3 both require **same area, both open**.
 *
 * The spec states it for rule 2; it holds for rule 3 too, because a weaker
 * title comparison needs more corroboration rather than less. An object with no
 * area matches only a target with no area — "unknown" is not a wildcard, and
 * treating it as one is how a title common to two areas gets bound to the wrong
 * one.
 */
function comparable(object: ExternalObject, target: MatchTarget): boolean {
  return (
    object.areaKey === target.areaKey &&
    object.closed === target.closed &&
    (target.accepts === undefined || target.accepts.includes(object.kind))
  );
}

/** Whether a target may take a link of this external kind at all. */
function accepts(target: MatchTarget, kind: ExternalKind): boolean {
  return target.accepts === undefined || target.accepts.includes(kind);
}

/**
 * Exactly one target, or nothing.
 *
 * An ambiguous match is **not** a match. Two unbound initiatives with the same
 * title in the same area is precisely the situation where picking one is a coin
 * toss recorded as a decision, so the object falls through to the manual
 * remainder and a human reads both.
 */
function theOnlyOne(
  candidates: readonly MatchTarget[] | undefined,
  object: ExternalObject,
  classification: Classification,
): MatchTarget | undefined {
  if (candidates === undefined) return undefined;
  const viable = candidates.filter(
    (target) => target.kind === classification.kind && comparable(object, target),
  );
  return viable.length === 1 ? viable[0] : undefined;
}

/**
 * Resolve one external object against the unbound prisme entities.
 *
 * Returns `undefined` for rule 5 — the manual remainder, which is the number
 * the coverage report exists to keep small.
 */
export function resolve(
  object: ExternalObject,
  classification: Classification,
  targets: TargetIndex,
  options: ResolveOptions = DEFAULT_RESOLVE_OPTIONS,
): Proposal | undefined {
  // Rule 1 — the mapping the workspace already carried (Guard 4). Certain, and
  // the only rule whose result a machine may apply on its own.
  const mapped = object.mappedPrismeId;
  const mappedTarget = mapped === undefined ? undefined : targets.byId.get(mapped);
  if (mappedTarget !== undefined && accepts(mappedTarget, object.kind)) {
    return {
      rule: 'existing_mapping',
      confidence: RULE_CONFIDENCE.existing_mapping,
      prismeId: mappedTarget.prismeId,
    };
  }

  // Rule 2 — exact title, same area, both open.
  const exact = theOnlyOne(targets.byExact.get(exactForm(object.title)), object, classification);
  if (exact !== undefined) {
    return {
      rule: 'exact_title',
      confidence: RULE_CONFIDENCE.exact_title,
      prismeId: exact.prismeId,
    };
  }

  // Rule 3 — case, accents, punctuation and leading numbering folded away. A
  // title with nothing left after folding has no form to compare on.
  const relaxedForm = normalise(object.title);
  const relaxed =
    relaxedForm === ''
      ? undefined
      : theOnlyOne(targets.byNormalised.get(relaxedForm), object, classification);
  if (relaxed !== undefined) {
    return {
      rule: 'normalised_title',
      confidence: RULE_CONFIDENCE.normalised_title,
      prismeId: relaxed.prismeId,
    };
  }

  // Rule 4 — a suggestion with its score visible, never a link.
  const best = bestFuzzy(object, classification, targets, options.fuzzyThreshold);
  if (best !== undefined) {
    return {
      rule: 'fuzzy_title',
      confidence: RULE_CONFIDENCE.fuzzy_title,
      prismeId: best.target.prismeId,
      similarity: roundSimilarity(best.score),
    };
  }

  // Rule 5 — manual.
  return undefined;
}

interface Scored {
  readonly target: MatchTarget;
  readonly score: number;
}

/**
 * The single best fuzzy match above the threshold, or nothing.
 *
 * A tie is no match, for the same reason an ambiguous exact match is no match:
 * two targets the algorithm cannot separate are two targets a human must.
 */
function bestFuzzy(
  object: ExternalObject,
  classification: Classification,
  targets: TargetIndex,
  threshold: number,
): Scored | undefined {
  let best: Scored | undefined;
  let tied = false;

  for (const target of targets.all) {
    if (target.kind !== classification.kind) continue;
    if (!comparable(object, target)) continue;
    // The threshold and the word-level agreement test, together and never
    // apart — `fuzzyMatch` is the only door to rule 4.
    const score = fuzzyMatch(object.title, target.title, threshold);
    if (score === undefined) continue;
    if (best === undefined || score > best.score) {
      best = { target, score };
      tied = false;
    } else if (score === best.score) {
      tied = true;
    }
  }

  return tied ? undefined : best;
}

/**
 * What the cross-kind rule found: a key result, and the proposal to link it —
 * or an objective, and no proposal, because the key result it would be a part
 * of does not exist yet.
 */
export interface CrossKindMatch {
  readonly classification: Classification;
  readonly proposal?: Proposal | undefined;
}

/** Exactly one comparable target of `kind` under `key`, or nothing. */
function theOnlyOneOfKind(
  index: ReadonlyMap<string, readonly MatchTarget[]>,
  key: string,
  object: ExternalObject,
  kind: MatchTarget['kind'],
): MatchTarget | undefined {
  const viable = (index.get(key) ?? []).filter(
    (target) => target.kind === kind && comparable(object, target),
  );
  return viable.length === 1 ? viable[0] : undefined;
}

/**
 * An objective or a key result kept **as a task** — docs/13-migration.md §4,
 * "Key result, with that task as its anchor"; docs/19-how-it-works.md S1.
 *
 * The classifier reads structure and labels, never titles, so such a task
 * arrives as a loose task (left in place) or as a parent with subtasks
 * (an initiative), and rules 2–4 only ever compare a candidate with targets of
 * its own kind. This is the one place a title is compared **across** kinds:
 *
 * | The task's title is… | The candidate becomes | Proposal |
 * |---|---|---|
 * | an unbound key result's | `key_result` | link to that key result — rule 2 or 3 |
 * | an objective's, bound or not | `key_result` | none: the key result is written first |
 *
 * Only rules 2 and 3 cross kinds: a fuzzy title across kinds is a guess about
 * what a thing *is* as well as which one it is, and two guesses compound. Same
 * area and same open-or-closed, as for every title rule, and an ambiguous
 * match is no match.
 *
 * `objectives` is every objective, **including bound ones**: the objective an
 * owner adopted from its page is exactly the one a task kept beside it repeats,
 * and it is never offered as the link — only named as the reason.
 */
export function resolveAcrossKinds(
  object: ExternalObject,
  targets: TargetIndex,
  objectives: TargetIndex,
): CrossKindMatch | undefined {
  const forms = [
    { rule: 'exact_title' as const, key: exactForm(object.title), use: 'byExact' as const },
    {
      rule: 'normalised_title' as const,
      key: normalise(object.title),
      use: 'byNormalised' as const,
    },
  ].filter((form) => form.use === 'byExact' || form.key !== '');

  for (const form of forms) {
    const keyResult = theOnlyOneOfKind(targets[form.use], form.key, object, 'key_result');
    if (keyResult !== undefined) {
      return {
        classification: {
          kind: 'key_result',
          reason: 'a task titled as a key result — link it, and it is that key result’s task',
        },
        proposal: {
          rule: form.rule,
          confidence: RULE_CONFIDENCE[form.rule],
          prismeId: keyResult.prismeId,
        },
      };
    }
  }

  for (const form of forms) {
    if (theOnlyOneOfKind(objectives[form.use], form.key, object, 'objective') !== undefined) {
      return {
        classification: {
          kind: 'key_result',
          reason: 'a task titled as an objective — a key result of it, kept as a task',
        },
      };
    }
  }

  return undefined;
}
