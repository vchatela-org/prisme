import type { z } from 'zod';
import {
  computeProgress,
  countCompletions,
  objectiveCountsIn,
  resolveWeights,
  type AreaWeight,
  type ObjectiveStatus,
  type Year,
} from '@prisme/domain';
import type { areaCompletionsDto, balanceDto, unattributedCompletionsDto } from '../dto/area.js';
import { notFound } from '../http/errors.js';
import type { kpiDto } from '../dto/views.js';
import type { ApiStore } from '../store/types.js';
import { toDomainArea } from './convert.js';
import {
  dayText,
  measureCapacity,
  MS_PER_DAY,
  observedCapacity,
  startOfWeek,
  toDomainCompletion,
  type ObservedSource,
} from './observed-capacity.js';

/**
 * Measurement: declared versus observed capacity, and the KPI series behind it.
 *
 * This is the view that exists nowhere else, and the reason it is worth the
 * arithmetic: neither external tool can say what share of a month actually went
 * to each area, because neither knows the areas. The limitation is restated
 * here because it is restated where it is implemented in `@prisme/domain` —
 * this measures **attention routed through tasks**, not hours lived. Areas
 * whose work rarely becomes a task will read as starved. The bias errs toward
 * surfacing neglect, which is the safer direction, but it is a lens and not a
 * verdict.
 *
 * ### Asking about a past year
 *
 * `computeCapacity` resolves weights from the year `now` falls in, which is
 * exactly right and slightly awkward here: a chart of 2026 must use 2026's
 * weights even after 2027's land (ADR-0007). So a request for a past year is
 * answered as of the **last instant of that year** — the observation window is
 * that year's final four weeks, and the weights are that year's. A request for
 * the current year is answered as of now.
 */

export type BalanceShape = z.infer<typeof balanceDto>;
export type AreaCompletionsShape = z.infer<typeof areaCompletionsDto>;
export type UnattributedShape = z.infer<typeof unattributedCompletionsDto>;
export type KpiShape = z.infer<typeof kpiDto>;

export interface MeasureConfig {
  readonly capacityWindowWeeks: number;
  readonly defaultTaskMinutes: number;
}

export interface MeasureService {
  balance(year: number, weeks: number | undefined, now: Date): Promise<BalanceShape>;
  /**
   * The completions behind one area's row of {@link balance}, over the window
   * it measured — the same arguments, answered by the same window code.
   */
  areaCompletions(
    areaKey: string,
    year: number,
    weeks: number | undefined,
    now: Date,
  ): Promise<AreaCompletionsShape>;
  /**
   * Completions {@link balance} counted toward no area, over the window it
   * measured (S9) — the same arguments, the same window code.
   */
  unattributed(year: number, weeks: number | undefined, now: Date): Promise<UnattributedShape>;
  /** The range is explicit, so this one needs no clock of its own. */
  kpi(from: string, to: string, bucket: 'week' | 'month'): Promise<KpiShape>;
}

function startOfMonth(instant: Date): Date {
  return new Date(Date.UTC(instant.getUTCFullYear(), instant.getUTCMonth(), 1));
}

function bucketStart(instant: Date, bucket: 'week' | 'month'): Date {
  return bucket === 'week' ? startOfWeek(instant) : startOfMonth(instant);
}

/**
 * Every objective, page by page. The list is ordered (period, then created,
 * then id), so a page that comes back short is the last one. `total` is not
 * trusted: a KPI over an older year must see objectives the newest 200 push out.
 */
const OBJECTIVE_PAGE = 200;

async function listAllObjectives(store: ApiStore) {
  const items: Awaited<ReturnType<ApiStore['okr']['listObjectives']>>['items'][number][] = [];
  for (let offset = 0; ; offset += OBJECTIVE_PAGE) {
    const page = await store.okr.listObjectives({}, { limit: OBJECTIVE_PAGE, offset });
    items.push(...page.items);
    if (page.items.length < OBJECTIVE_PAGE) return items;
  }
}

/** Every bucket between two dates, so a gap reads as zero rather than as absence. */
function bucketsBetween(from: Date, to: Date, bucket: 'week' | 'month'): readonly Date[] {
  const buckets: Date[] = [];
  let cursor = bucketStart(from, bucket);
  while (cursor.getTime() <= to.getTime()) {
    buckets.push(cursor);
    cursor =
      bucket === 'week'
        ? new Date(cursor.getTime() + 7 * MS_PER_DAY)
        : new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, 1));
  }
  return buckets;
}

/**
 * The window a balance reading covers: how long, ending when, and from where.
 *
 * One function, called by both the balance and the list of what it counted, so
 * the two can never measure different weeks.
 */
function measurementWindow(
  year: number,
  weeks: number | undefined,
  now: Date,
  defaultWeeks: number,
): { readonly windowWeeks: number; readonly asOf: Date; readonly windowStart: Date } {
  const windowWeeks = weeks ?? defaultWeeks;
  const asOf =
    year === now.getUTCFullYear() ? now : new Date(Date.UTC(year, 11, 31, 23, 59, 59, 999));
  return {
    windowWeeks,
    asOf,
    windowStart: new Date(asOf.getTime() - windowWeeks * 7 * MS_PER_DAY),
  };
}

export function createMeasureService(store: ApiStore, config: MeasureConfig): MeasureService {
  return {
    async balance(year: number, weeks: number | undefined, now: Date): Promise<BalanceShape> {
      const { windowWeeks, asOf, windowStart } = measurementWindow(
        year,
        weeks,
        now,
        config.capacityWindowWeeks,
      );

      const [areaRecords, weightRecords, coverage] = await Promise.all([
        store.areas.list(),
        store.areas.weights(),
        store.capacity.coverage(),
      ]);

      const areas = areaRecords.map(toDomainArea);
      const weights: AreaWeight[] = weightRecords.map((record) => ({
        areaKey: record.areaKey,
        year: record.year as Year,
        weightPct: record.weightPct,
      }));

      const { observed, capacity } = await measureCapacity({
        store,
        areas,
        weights,
        windowWeeks,
        windowStart,
        asOf,
        coverage,
        defaultMinutes: config.defaultTaskMinutes,
      });

      const resolved = resolveWeights(weights, year as Year);
      const nameByKey = new Map(areaRecords.map((record) => [record.key, record.name]));

      return {
        from: dayText(observed.from),
        to: dayText(asOf),
        windowWeeks,
        weightYear: year,
        weightSourceYear: resolved.sourceYear ?? null,
        stale: resolved.stale,
        observedSource: observed.source,
        observedThrough:
          observed.coveredThrough === undefined ? null : dayText(observed.coveredThrough),
        areas: capacity.map((entry) => ({
          areaKey: entry.areaKey,
          name: nameByKey.get(entry.areaKey) ?? entry.areaKey,
          kind: entry.kind,
          countsTowardCapacity: entry.countsTowardCapacity,
          minutes: entry.minutes,
          completions: entry.completions,
          actualSharePct: entry.actualSharePct,
          targetSharePct: entry.targetSharePct ?? null,
          balanceFactor: entry.balanceFactor,
          stale: entry.stale,
          minutesBySource: entry.minutesBySource,
          runHoursPerWeek: entry.runHoursPerWeek ?? null,
          runBudgetHoursPerWeek: entry.runBudgetHoursPerWeek ?? null,
        })),
      };
    },

    async unattributed(year, weeks, now): Promise<UnattributedShape> {
      const { windowWeeks, asOf, windowStart } = measurementWindow(
        year,
        weeks,
        now,
        config.capacityWindowWeeks,
      );
      const observed = await observedCapacity({
        store,
        windowWeeks,
        windowStart,
        asOf,
        coverage: await store.capacity.coverage(),
      });
      // The anchor subtree holds only work prisme already attributes, so before
      // a backfill there is nothing unattributed to find, and it says so.
      const items =
        observed.source === 'capacity_week'
          ? await store.capacity.unattributed(observed.from, observed.until)
          : [];
      return {
        from: dayText(observed.from),
        to: dayText(asOf),
        windowWeeks,
        observedSource: observed.source,
        total: items.reduce((sum, item) => sum + item.completions, 0),
        items: items.map((item) => ({ ...item })),
      };
    },

    async areaCompletions(areaKey, year, weeks, now): Promise<AreaCompletionsShape> {
      const { windowWeeks, asOf, windowStart } = measurementWindow(
        year,
        weeks,
        now,
        config.capacityWindowWeeks,
      );

      const [areaRecords, coverage] = await Promise.all([
        store.areas.list(),
        store.capacity.coverage(),
      ]);
      if (!areaRecords.some((record) => record.key === areaKey)) throw notFound('area', areaKey);

      // The same choice of record the balance makes, made by the same code —
      // so this lists the window the balance measured, from the record it read.
      const observed = await observedCapacity({
        store,
        windowWeeks,
        windowStart,
        asOf,
        coverage,
      });

      const completions: AreaCompletionsShape['completions'] =
        observed.source === 'capacity_week'
          ? (await store.capacity.completions(areaKey, observed.from, observed.until)).map(
              (row) => ({
                externalTaskId: row.externalTaskId,
                completedAt: row.completedAt.toISOString(),
                content: row.content,
                minutes: row.minutes,
                // The backfill labels a Signals completion `recorded` with no
                // minutes, because its column needs a value; there is no tier
                // to name for time that was never counted.
                minutesSource: row.lane === 'signals' ? null : row.minutesSource,
                ritual: row.lane === 'ritual',
              }),
            )
          : countCompletions(
              (await store.initiatives.completions(windowStart)).map(toDomainCompletion),
              areaRecords.map(toDomainArea),
              { weeks: windowWeeks, defaultMinutes: config.defaultTaskMinutes },
              asOf,
            )
              .filter((row) => row.areaKey === areaKey)
              .reverse()
              .map((row) => ({
                externalTaskId: row.id,
                completedAt: row.completedAt.toISOString(),
                // The anchor subtree mirrors no title (docs/11-ownership.md §5).
                content: null,
                minutes: row.minutes,
                minutesSource: row.source ?? null,
                ritual: false,
              }));

      const minutesBySource = { recorded: 0, declared: 0, default: 0 };
      for (const row of completions) {
        if (row.minutesSource !== null) minutesBySource[row.minutesSource] += row.minutes;
      }

      return {
        areaKey,
        from: dayText(observed.from),
        to: dayText(asOf),
        windowWeeks,
        observedSource: observed.source,
        observedThrough:
          observed.coveredThrough === undefined ? null : dayText(observed.coveredThrough),
        totals: {
          completions: completions.length,
          minutes: completions.reduce((total, row) => total + row.minutes, 0),
          minutesBySource,
        },
        completions,
      };
    },

    async kpi(from, to, bucket): Promise<KpiShape> {
      const fromAt = new Date(`${from}T00:00:00.000Z`);
      const toAt = new Date(`${to}T23:59:59.999Z`);

      const [areaRecords, coverage, rituals, objectives] = await Promise.all([
        store.areas.list(),
        store.capacity.coverage(),
        store.lanes.rituals(),
        listAllObjectives(store),
      ]);

      const buckets = bucketsBetween(fromAt, toAt, bucket);
      const labels = buckets.map(dayText);
      const indexByLabel = new Map(labels.map((label, index) => [label, index]));

      const zeroes = (): number[] => labels.map(() => 0);
      const completionsByArea = new Map<string, number[]>();
      const minutesByArea = new Map<string, number[]>();
      for (const area of areaRecords) {
        completionsByArea.set(area.key, zeroes());
        minutesByArea.set(area.key, zeroes());
      }

      const kindByKey = new Map(areaRecords.map((record) => [record.key, record.kind]));

      /*
       * The same choice the balance makes, made once here: the materialised
       * history if the backfill has covered any of the range, the anchor
       * subtree otherwise, and the response says which.
       *
       * The buckets are whole weeks or whole months and `capacity_week` is
       * weekly, so a monthly bucket sums the weeks whose Monday falls in it —
       * which is the same convention `bucketStart` uses for a completion, so a
       * week is never split between two buckets either way.
       */
      const weeks =
        coverage === undefined
          ? []
          : await store.capacity.weeks(
              dayText(bucketStart(fromAt, 'week')),
              dayText(new Date(bucketStart(toAt, 'week').getTime() + 7 * MS_PER_DAY)),
            );

      const observedSource: ObservedSource = weeks.length > 0 ? 'capacity_week' : 'task_mirror';

      // The Mondays in each bucket, counted from the first Monday of the range
      // to the last instant of it, inclusive: a week is in the bucket its Monday
      // falls in, the same rule the weeks themselves are bucketed by.
      const mondaysInBucket = zeroes();
      for (
        let monday = bucketStart(fromAt, 'week');
        monday.getTime() <= toAt.getTime();
        monday = new Date(monday.getTime() + 7 * MS_PER_DAY)
      ) {
        const index = indexByLabel.get(dayText(bucketStart(monday, bucket)));
        if (index !== undefined) mondaysInBucket[index] = (mondaysInBucket[index] ?? 0) + 1;
      }

      if (observedSource === 'capacity_week') {
        for (const week of weeks) {
          const index = indexByLabel.get(
            dayText(bucketStart(new Date(`${week.weekStart}T00:00:00.000Z`), bucket)),
          );
          if (index === undefined) continue;

          const counts = completionsByArea.get(week.areaKey);
          if (counts !== undefined) counts[index] = (counts[index] ?? 0) + week.completions;

          // Signals contribute volume and no time: responding to an alert is
          // not a choice about how to spend a week (ADR-0014).
          if (kindByKey.get(week.areaKey) === 'signals') continue;
          const minutes = minutesByArea.get(week.areaKey);
          if (minutes !== undefined) minutes[index] = (minutes[index] ?? 0) + week.minutes;
        }
      } else {
        // Half-open on the left, matching the capacity window: two adjacent
        // ranges never count the same completion twice.
        const completions = await store.initiatives.completions(new Date(fromAt.getTime() - 1));

        for (const completion of completions) {
          if (completion.completedAt > toAt || completion.completedAt < fromAt) continue;
          const index = indexByLabel.get(dayText(bucketStart(completion.completedAt, bucket)));
          if (index === undefined) continue;

          const counts = completionsByArea.get(completion.areaKey);
          if (counts === undefined) continue;
          counts[index] = (counts[index] ?? 0) + 1;

          if (kindByKey.get(completion.areaKey) === 'signals') continue;
          const minutes = minutesByArea.get(completion.areaKey);
          if (minutes === undefined) continue;
          minutes[index] =
            (minutes[index] ?? 0) + (completion.recordedMinutes ?? config.defaultTaskMinutes);
        }
      }

      const points = (values: readonly number[]) =>
        labels.map((periodStart, index) => ({ periodStart, value: values[index] ?? 0 }));

      const runArea = areaRecords.find((record) => record.kind === 'run');
      const runMinutes =
        runArea === undefined ? zeroes() : (minutesByArea.get(runArea.key) ?? zeroes());
      // How many weeks a bucket holds, to turn its minutes into hours a week. A
      // month is whole weeks by their Monday, so it holds four or five of them,
      // and 52/12 reads a steady ten hours a week as 11.5 or 9.2 (a 4- or 5-week
      // month). The task mirror has no weeks to count, so it keeps the average.
      const weeksPerBucket = labels.map((_, index) => {
        if (bucket === 'week') return 1;
        if (observedSource !== 'capacity_week') return 52 / 12;
        return mondaysInBucket[index] ?? 0;
      });

      const signalsAreas = areaRecords.filter((record) => record.kind === 'signals');
      const signals = zeroes();
      for (const area of signalsAreas) {
        const counts = completionsByArea.get(area.key) ?? [];
        counts.forEach((value, index) => {
          signals[index] = (signals[index] ?? 0) + value;
        });
      }

      // From the start of the first bucket, not from `from`: a period that began
      // before `from` still counts in the bucket it falls in, and starting at
      // `from` would cut it off and read the bucket as zero.
      const adherence = await store.lanes.adherence(
        rituals.map((ritual) => ritual.id),
        dayText(bucketStart(fromAt, bucket)),
        to,
      );

      // Only what was under way in the window is measured in it (ADR-0035): an
      // objective whose period does not overlap it — next year's above all — and
      // a draft, which never started, have no attainment to report here.
      const measured = objectives.filter((objective) =>
        objectiveCountsIn(
          {
            type: objective.type,
            period: objective.period,
            status: objective.status as ObjectiveStatus,
          },
          from,
          to,
        ),
      );
      const keyResults = await store.okr.keyResults(measured.map((objective) => objective.id));

      return {
        from,
        to,
        bucket,
        observedSource,
        throughput: areaRecords.map((record) => ({
          areaKey: record.key,
          kind: record.kind,
          points: points(completionsByArea.get(record.key) ?? []),
        })),
        minutes: areaRecords.map((record) => ({
          areaKey: record.key,
          kind: record.kind,
          points: points(minutesByArea.get(record.key) ?? []),
        })),
        runHours: {
          budgetHoursPerWeek: runArea?.runBudgetHoursPerWeek ?? null,
          points: points(
            runMinutes.map((minutes, index) => {
              const weekCount = weeksPerBucket[index] ?? 0;
              return weekCount === 0 ? 0 : minutes / 60 / weekCount;
            }),
          ),
        },
        signalsVolume: points(signals),
        ritualAdherence: rituals.map((ritual) => {
          const own = adherence.filter((entry) => entry.ritualId === ritual.id);
          // A bucket is the sum of the periods in it, so a month of weekly
          // periods reads as its share of the weeks, not as its last week.
          const completed = zeroes();
          const possible = zeroes();
          for (const entry of own) {
            const index = indexByLabel.get(
              dayText(bucketStart(new Date(`${entry.periodStart}T00:00:00.000Z`), bucket)),
            );
            if (index === undefined) continue;
            completed[index] = (completed[index] ?? 0) + entry.completions;
            possible[index] = (possible[index] ?? 0) + entry.opportunities;
          }
          // A period with no opportunity is no reading, so it is null and the
          // chart draws a gap. A period with opportunities and no completion is
          // a real 0: the habit was missed.
          const values = completed.map((count, index) => {
            const total = possible[index] ?? 0;
            return total === 0 ? null : (count / total) * 100;
          });
          return {
            ritualId: ritual.id,
            name: ritual.name,
            targetAdherencePct: ritual.targetAdherencePct,
            points: labels.map((periodStart, index) => ({
              periodStart,
              value: values[index] ?? null,
            })),
          };
        }),
        objectiveAttainment: measured.map((objective) => {
          const own = keyResults.filter((keyResult) => keyResult.objectiveId === objective.id);
          const computed = own
            .map((keyResult) => computeProgress(keyResult.taskDone, keyResult.taskTotal))
            .filter((value): value is number => value !== undefined);

          return {
            objectiveId: objective.id,
            title: objective.title,
            period: objective.period,
            progressSelfPct:
              own.length === 0
                ? null
                : own.reduce((total, keyResult) => total + keyResult.progressSelf, 0) / own.length,
            progressComputedPct:
              computed.length === 0
                ? null
                : computed.reduce((total, value) => total + value, 0) / computed.length,
          };
        }),
      };
    },
  };
}
