/**
 * Reads one number typed by a person, in English or French notation.
 *
 * `Number()` takes "1.5" and refuses "1,5", so a French keyboard left the
 * form's submit button disabled with nothing to say why. Returns NaN for
 * anything that is not one plain number, including "1,500" and "1.234,5",
 * whose separators cannot be told apart from a thousands mark.
 */
export function parseDecimal(raw: string): number {
  // Spaces are thousands separators only between digits: "1 234,5" is one number.
  const grouped = raw.trim().replace(/(\d)[ \u00A0\u202F](?=\d)/g, '$1');
  if (!/^[+-]?\d+(?:[.,]\d+)?$/.test(grouped)) return Number.NaN;
  // A comma then exactly three digits is ambiguous: a decimal or a thousands mark.
  if (/,\d{3}$/.test(grouped)) return Number.NaN;
  return Number(grouped.replace(',', '.'));
}
