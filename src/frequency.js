// Frequency copy and small pure helpers for the settings sheet, the Button and the stats.
// No clock and no DOM. Every sentence is warm: periods without a Press are "rested" or "free", never anything harsher.

import { FREQ_LIMITS, diffDays, weekday } from './rules.js';

const TIMES = { 1: 'Once', 2: 'Twice', 3: '3 times' };

/** "Once a day", "Twice a week", "Every 3 days". */
export function frequencyLabel(f) {
  if (f.kind === 'days') return `Every ${f.n} days`;
  const per = f.kind === 'week' ? 'a week' : 'a day';
  return `${TIMES[f.n] || `${f.n} times`} ${per}`;
}

/** True for the original rhythm, once a day. Its Button, cue and stats keep their original look. */
export const isDailyOnce = (f) => f.kind === 'day' && f.n === 1;

/** The tiny unit label shown beside the streak number of a non-daily habit: "wk" or "x2d"; empty for a daily habit. */
export function unitLabel(f) {
  if (f.kind === 'week') return 'wk';
  if (f.kind === 'days') return `x${f.n}d`;
  return '';
}

/** What one step is, in words, for accessible labels. */
export function stepWord(f, count = 2) {
  if (f.kind === 'week') return count === 1 ? 'week' : 'weeks';
  if (f.kind === 'days') return count === 1 ? `block of ${f.n} days` : `blocks of ${f.n} days`;
  return count === 1 ? 'day' : 'days';
}

/** The quiet progress line under the Button, or '' for a habit that is once a day. */
export function progressLine(f, count) {
  if (isDailyOnce(f)) return '';
  if (f.kind === 'day') return `${count} of ${f.n} today`;
  if (f.kind === 'week') return `${count} of ${f.n} this week`;
  return `Once every ${f.n} days`;
}

/** When the Button returns, from pressProgress().daysUntilBack. Returns 'tomorrow', 'week' or 'days'. */
export function backKind(kind, daysUntilBack) {
  if (daysUntilBack <= 1) return 'tomorrow';
  return kind === 'week' ? 'week' : 'days';
}

/** The default count to offer when the user switches to a kind. */
export function defaultCount(kind) {
  return { day: 1, week: 3, days: 2 }[kind];
}

export function clampCount(kind, n) {
  const { min, max } = FREQ_LIMITS[kind];
  const v = Math.round(Number(n));
  return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : min;
}

/** Unit text next to the stepper in the settings sheet. */
export function countWord(kind) {
  return { day: 'times a day', week: 'times a week', days: 'days between presses' }[kind];
}

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "tomorrow", "on Sunday" within the next week, otherwise a date, so a weekday is never ambiguous. */
function whenText(from, today) {
  const d = diffDays(today, from);
  if (d <= 1) return 'tomorrow';
  if (d <= 6) return `on ${DAY_NAMES[weekday(from)]}`;
  const [, m, day] = from.split('-').map(Number);
  return `on ${day} ${MONTHS[m - 1]}`;
}

/** The plain line in the sheet saying when a change starts. `from` and `today` are game days. */
export function startLine(from, today, noChange = false, hasPending = false) {
  if (noChange) {
    return hasPending ? 'This is your current rhythm. Saving will cancel the change that is waiting to start.' : 'This is your current rhythm. Nothing will change.';
  }
  const d = diffDays(today, from);
  if (d <= 0) return 'Starts now. Your world and streak stay as they are.';
  const when = whenText(from, today);
  return `Starts ${when}. Until then your current rhythm stays, and your world and streak stay as they are.`;
}

/** A note about a change that is waiting to start. */
export function pendingLine(pending, today) {
  if (!pending) return '';
  return `${frequencyLabel(pending)} starts ${whenText(pending.from, today)}.`;
}
