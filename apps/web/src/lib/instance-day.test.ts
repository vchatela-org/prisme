import { describe, expect, it } from 'vitest';
import { calendarDayIn } from './instance-day';

describe('calendarDayIn', () => {
  // 23:30 UTC on the last day of the year is already the next day in Paris.
  const lateUtc = new Date('2026-12-31T23:30:00Z');

  it('reads the day in the instance time zone', () => {
    expect(calendarDayIn('Europe/Paris', lateUtc)).toBe('2027-01-01');
  });

  it('reads the UTC day when the instance is in UTC', () => {
    expect(calendarDayIn('UTC', lateUtc)).toBe('2026-12-31');
  });
});
