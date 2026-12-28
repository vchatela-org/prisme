import {
  CAPACITY_WINDOW_DEFAULTS,
  computeCapacity,
  computeCapacityFrom,
  parseCalendarDate,
  type Area,
  type AreaCapacity,
  type AreaObservation,
  type AreaWeight,
  type CalendarDate,
  type DurationSource,
} from '@prisme/domain';
import type {
  ApiStore,
  BackfillCoverageRecord,
  CapacityWeekRecord,
  CompletionRecord,
} from '../store/types.js';

/**
 * Which record the observed side was measured from (W13).
 *
 * `capacity_week` is the backfill's output: **every** completion it could
 * reach, attributed through `area_mapping` and duration-estimated by the
 * preference order. `task_mirror` is the anchor subtree — everything prisme
 * mirrors for an initiative it already knows about, and nothing before prisme
 * existed.
 *
 * This is a field rather than a footnote because the two give different numbers
 * for the same week, and a reader comparing two months deserves to know which
 * one they are looking at. Before the backfill has run there is no materialised
 * history to read, and the API says so instead of showing zeroes.
 */
export type ObservedSource = 'capacity_week' | 'task_mirror';

export const MS_PER_DAY = 86_400_000;

export function dayText(instant: Date): CalendarDate {
  return parseCalendarDate(instant.toISOString().slice(0, 10));
}

/** The Monday of the week an instant falls in, in UTC. */
export function startOfWeek(instant: Date): Date {
  const day = new Date(
    Date.UTC(instant.getUTCFullYear(), instant.getUTCMonth(), instant.getUTCDate()),
  );
  // getUTCDay: 0 is Sunday, so Sunday steps back six days rather than none.
  const offset = (day.getUTCDay() + 6) % 7;
  return new Date(day.getTime() - offset * MS_PER_DAY);
}

/**
 * Which record the observed side came from, and the totals it holds.
 *
 * `capacity_week` is **week-granular** — one row is a whole Monday-to-Sunday
 * week — so when it is the source the window is defined in whole weeks rather
 * than in days: counting back from the week `asOf` falls in keeps the window
 * `windowWeeks` long *and* makes every row it reads a row it uses entirely. The
 * alternative, snapping the day window onto weeks, would count up to six days
 * outside the window it reports.
 *
 * The anchor-subtree fallback keeps the day-precise window, because that is
 * what its data can be filtered by.
 */
export interface ObservedCapacity {
  readonly source: ObservedSource;
  /** The first instant the numbers actually cover. */
  readonly from: Date;
  /**
   * The end of the weeks read, exclusive — for `capacity_week`, the Monday
   * after the week `asOf` falls in. Unused by the anchor-subtree fallback,
   * whose window ends at `asOf` inclusive.
   */
  readonly until: Date;
  readonly observations: readonly AreaObservation[];
  readonly coveredThrough: Date | undefined;
}

export async function observedCapacity(options: {
  readonly store: ApiStore;
  readonly windowWeeks: number;
  readonly windowStart: Date;
  readonly asOf: Date;
  readonly coverage: BackfillCoverageRecord | undefined;
}): Promise<ObservedCapacity> {
  const { store, windowWeeks, windowStart, asOf, coverage } = options;

  const lastWeekStart = startOfWeek(asOf);
  const firstWeekStart = new Date(lastWeekStart.getTime() - (windowWeeks - 1) * 7 * MS_PER_DAY);
  const afterLastWeek = new Date(lastWeekStart.getTime() + 7 * MS_PER_DAY);

  const rows =
    coverage === undefined
      ? []
      : await store.capacity.weeks(dayText(firstWeekStart), dayText(afterLastWeek));

  if (rows.length === 0) {
    // Either no backfill has ever run or it covered nothing in this window.
    // Both mean the anchor subtree is the only record prisme has, and the
    // response says so rather than showing a window of zeroes.
    return {
      source: 'task_mirror',
      from: windowStart,
      until: asOf,
      observations: [],
      coveredThrough: coverage?.coveredThrough,
    };
  }

  return {
    source: 'capacity_week',
    from: firstWeekStart,
    until: afterLastWeek,
    observations: observationsFromWeeks(rows),
    coveredThrough: coverage?.coveredThrough,
  };
}

/** Per-area totals, summed across the materialised weeks. */
export function observationsFromWeeks(
  rows: readonly CapacityWeekRecord[],
): readonly AreaObservation[] {
  const byArea = new Map<
    string,
    { completions: number; minutes: Record<DurationSource, number> }
  >();

  for (const row of rows) {
    const own = byArea.get(row.areaKey) ?? {
      completions: 0,
      minutes: { recorded: 0, declared: 0, default: 0 },
    };
    own.completions += row.completions;
    own.minutes.recorded += row.minutesRecorded;
    own.minutes.declared += row.minutesDeclared;
    own.minutes.default += row.minutesDefault;
    byArea.set(row.areaKey, own);
  }

  return [...byArea].map(([areaKey, own]) => ({
    areaKey,
    completions: own.completions,
    minutesBySource: own.minutes,
  }));
}

export function toDomainCompletion(completion: CompletionRecord) {
  return {
    id: completion.id,
    areaKey: completion.areaKey,
    completedAt: completion.completedAt,
    recordedMinutes: completion.recordedMinutes,
  };
}

/**
 * What each area received over a window, from whichever record covers it.
 *
 * One function for the balance screen and for the ranking: the balance factor
 * in a score must be the one the balance shows, so the choice of record is
 * made once (ADR-0040).
 */
export async function measureCapacity(options: {
  readonly store: ApiStore;
  readonly areas: readonly Area[];
  readonly weights: readonly AreaWeight[];
  readonly windowWeeks: number;
  readonly windowStart: Date;
  readonly asOf: Date;
  readonly coverage: BackfillCoverageRecord | undefined;
  readonly defaultMinutes: number;
}): Promise<{ readonly observed: ObservedCapacity; readonly capacity: readonly AreaCapacity[] }> {
  const { store, areas, weights, windowWeeks, windowStart, asOf, coverage, defaultMinutes } =
    options;

  const windowSpec = {
    ...CAPACITY_WINDOW_DEFAULTS,
    weeks: windowWeeks,
    defaultMinutes,
    weights: [...weights],
  };

  const observed = await observedCapacity({
    store,
    windowWeeks,
    windowStart,
    asOf,
    coverage,
  });

  const capacity =
    observed.source === 'capacity_week'
      ? computeCapacityFrom(observed.observations, areas, windowSpec, asOf)
      : computeCapacity(
          (await store.initiatives.completions(windowStart)).map(toDomainCompletion),
          areas,
          windowSpec,
          asOf,
        );

  return { observed, capacity };
}
