import { webRuntime } from './runtime';

/**
 * Today, as the instance's own calendar says it is.
 *
 * The API judges periods on the day of the instance's time zone, so a screen
 * that said "today" in UTC showed the wrong day for the hours either side of
 * midnight in Paris: the objective that had just ended still looked current.
 */

/** Today's calendar day in an IANA timezone, as `YYYY-MM-DD`. */
export function calendarDayIn(timezone: string, now: Date): string {
  // `en-CA` formats a date as ISO year-month-day, the shape the rest of the
  // web tier compares as text.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

/** Today in the instance's time zone, as `YYYY-MM-DD`. */
export function instanceToday(): string {
  return calendarDayIn(webRuntime().config.timezone, new Date());
}
