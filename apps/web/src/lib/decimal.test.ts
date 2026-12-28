import { describe, expect, it } from 'vitest';
import { parseDecimal } from './decimal';

describe('parseDecimal', () => {
  it.each([
    ['1,5', 1.5],
    ['1.5', 1.5],
    ['12', 12],
    ['1 234,5', 1234.5],
    ['-3', -3],
    ['1,500', Number.NaN],
    ['1.234,5', Number.NaN],
    ['', Number.NaN],
    ['abc', Number.NaN],
  ])('reads %j as %s', (raw, expected) => {
    expect(parseDecimal(raw)).toBe(expected);
  });
});
