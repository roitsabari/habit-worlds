// The one stat on the main screen: the current streak number. Everything else lives in the stats layer (stats.js).

/**
 * The one stat on the main screen: the current streak number, or null while it is 0.
 * A non-daily habit adds a tiny `unit` ("wk", "x2d") and a `word` for the accessible label ("weeks").
 */
export function streakCount(streak, unit = '', word = '') {
  const n = Math.max(0, Math.floor(Number(streak) || 0));
  if (!n) return null;
  const out = { text: String(n), label: `Current streak: ${n}${word ? ` ${word}` : ''}` };
  if (unit) out.unit = unit;
  return out;
}
