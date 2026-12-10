// Late logging: a Do habit can log yesterday until 12:00 today, at most two late days per calendar week.
// Pure: no DOM, no storage, no clock. `now` is always an argument. A late Press is a normal Press for the rules
// (it goes into `presses`); `latePresses` only remembers which Presses were late, so the stats can mark them.

import { gameDay, addDays, weekday, isGameDay, periodAt } from './rules.js';

export const LATE_QUOTA = 2;
export const WINDOW_OPEN_HOUR = 4; // yesterday is fixable from the Day Boundary...
export const WINDOW_CLOSE_HOUR = 12; // ...until noon

const toMs = (now) => (now instanceof Date ? now.getTime() : Number(now));
const sundayOf = (day) => addDays(day, -weekday(day));

/** True while device-local time is 04:00-11:59. From 00:00-03:59 the old day is still today, so there is no window. */
export function windowOpen(now) {
  const h = new Date(toMs(now)).getHours();
  return h >= WINDOW_OPEN_HOUR && h < WINDOW_CLOSE_HOUR;
}

/** The game day a late log would fix: yesterday. */
export const lateDay = (now) => addDays(gameDay(now), -1);

/** The late list kept to readable days, sorted. Every entry must match a Press on that day (one entry per late Press). */
export function sanitizeLatePresses(raw, presses) {
  if (!Array.isArray(raw) || !Array.isArray(presses)) return [];
  const have = new Map();
  for (const d of presses) have.set(d, (have.get(d) || 0) + 1);
  const used = new Map();
  const out = [];
  for (const d of raw.filter(isGameDay).sort()) {
    const n = (used.get(d) || 0) + 1;
    if (n > (have.get(d) || 0)) continue;
    used.set(d, n);
    out.push(d);
  }
  return out;
}

/** Distinct late days in the Sunday-to-Saturday week of `day`. */
export function lateDaysInWeek(latePresses, day) {
  const sun = sundayOf(day);
  const sat = addDays(sun, 6);
  return new Set((latePresses || []).filter((d) => d >= sun && d <= sat)).size;
}

/** Late logs left in the week of the day being fixed (not the week of the tap). */
export const quotaLeft = (latePresses, day) => Math.max(0, LATE_QUOTA - lateDaysInWeek(latePresses, day));

/** The warm line about the quota. */
export function quotaLine(left) {
  if (left >= LATE_QUOTA) return `${left} late logs left this week, in case you need them.`;
  if (left === 1) return '1 late log left this week.';
  return "This week's late logs are used. Yesterday stays a rested day, and that's part of the rhythm.";
}

export const CLOSED_LINE = 'The window for yesterday has closed.';

/**
 * Where late logging stands for yesterday.
 * { day, open, eligible, reason, left, needed, kind }
 * reason (why not eligible, first that applies): 'avoid', 'closed', 'before-start', 'done', 'quota', or null.
 * `needed` is how many Presses a late log adds: the rest of a day's goal for a few-a-day habit, else one.
 */
export function lateStatus(presses, latePresses, now, log, type) {
  const today = gameDay(now);
  const day = addDays(today, -1);
  const open = windowOpen(now);
  const left = quotaLeft(latePresses, day);
  const out = { day, open, eligible: false, reason: null, left, needed: 0, kind: null };
  if (type === 'avoid') return { ...out, reason: 'avoid' };
  const mine = presses.filter((d) => d <= today);
  if (!mine.length || day < mine.reduce((a, b) => (a < b ? a : b))) return { ...out, reason: open ? 'before-start' : 'closed' };
  const p = periodAt(log, day);
  out.kind = p.kind;
  if (!open) return { ...out, reason: 'closed' };
  const inPeriod = mine.filter((d) => d >= p.start && d <= p.end);
  const onDay = inPeriod.filter((d) => d === day).length;
  const distinct = new Set(inPeriod).size;
  let needed = 0;
  if (p.kind === 'day') needed = Math.max(0, p.goal - onDay);
  else if (onDay === 0 && distinct < p.goal) needed = 1;
  out.needed = needed;
  if (!needed) return { ...out, reason: 'done' };
  if (left <= 0) return { ...out, reason: 'quota' };
  return { ...out, eligible: true };
}

/**
 * Applies a late log. Returns { presses, latePresses, day, added } or null when it is not allowed.
 * The day is added to the Presses (a normal Press for the rules) and to the late list, once per Press added.
 */
export function applyLate(presses, latePresses, now, log, type) {
  const st = lateStatus(presses, latePresses, now, log, type);
  if (!st.eligible) return null;
  const add = Array.from({ length: st.needed }, () => st.day);
  return {
    presses: [...presses, ...add].sort(),
    latePresses: [...(latePresses || []), ...add].sort(),
    day: st.day,
    added: st.needed,
  };
}
