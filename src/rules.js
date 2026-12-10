// Pure rules for Habit Worlds. Nothing here reads the clock: `now` is always an argument.
//
// The engine works in periods. A period is one game day, one calendar week (always Sunday 4am to Sunday 4am, never stretched)
// or a block of N game days. A habit that is once a day is simply a period of one day with a goal of one Press,
// so the original daily rules are a special case of the same engine.

export const DAY_BOUNDARY_HOUR = 4;
export const DIM_AFTER_MISSES = 1;
export const REGRESS_EVERY_MISSES = 3;

export const STAGES = [
  { id: 'seed', name: 'Seed', at: 1 },
  { id: 'leaves', name: 'Leaves', at: 7 },
  { id: 'buds', name: 'Buds', at: 14 },
  { id: 'flowers', name: 'Flowers', at: 30 },
  { id: 'season', name: 'Season', at: 50 },
  { id: 'golden-hour', name: 'Golden Hour', at: 75 },
  { id: 'tree', name: 'Tree', at: 100 },
];

export const MILESTONES = STAGES.slice(1).map((s) => s.at);

// Frequency: kind 'day' = n Presses a day, 'week' = n Presses a week (on different days), 'days' = one Press every n days.
export const FREQ_KINDS = ['day', 'week', 'days'];
export const FREQ_LIMITS = { day: { min: 1, max: 3 }, week: { min: 1, max: 6 }, days: { min: 2, max: 14 } };
export const DEFAULT_FREQUENCY = Object.freeze({ kind: 'day', n: 1 });
export const MAX_PRESSES_PER_DAY = 3;

const pad = (n) => String(n).padStart(2, '0');

function toMs(now) {
  return now instanceof Date ? now.getTime() : Number(now);
}

/** True for a real calendar day written YYYY-MM-DD (1970 or later). */
export function isGameDay(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  if (y < 1970) return false;
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

/** Game day (YYYY-MM-DD) for a moment: device-local time shifted back by the Day Boundary hour. */
export function gameDay(now) {
  const d = new Date(toMs(now));
  const day = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  return d.getHours() < DAY_BOUNDARY_HOUR ? addDays(day, -1) : day;
}

function dayNumber(day) {
  const [y, m, d] = day.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86400000);
}

export function addDays(day, n) {
  const [y, m, d] = day.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

export function diffDays(from, to) {
  return dayNumber(to) - dayNumber(from);
}

/** Day of the week of a game day, Sunday = 0. Pure calendar math, so a DST change never moves a boundary. */
export function weekday(day) {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/**
 * The last game day whose period is final at `now`. A period is final only after its late window, so a fix made
 * in the window is never punished: Do periods settle at 12:00 the day after they end, Avoid days at 04:00 two days
 * after. A weekly week that ends Saturday is therefore evaluated at Sunday 12:00. Pure calendar math on the
 * device-local clock; `type` is 'avoid' or anything else (Do).
 */
export function settledThrough(now, type) {
  const d = new Date(toMs(now));
  if (type === 'avoid') return addDays(gameDay(now), -2);
  const day = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  return addDays(day, d.getHours() >= 12 ? -1 : -2);
}

/** Index of the Stage for a Streak. Streak 0 (nothing pressed yet) is Seed. */
export function stageIndexForStreak(streak) {
  let idx = 0;
  for (let i = 0; i < STAGES.length; i++) if (streak >= STAGES[i].at) idx = i;
  return idx;
}

function regressedStreak(streak) {
  const idx = stageIndexForStreak(streak);
  return Math.max(1, STAGES[Math.max(0, idx - 1)].at);
}

/** Milliseconds until the next Day Boundary (4am local). */
export function msUntilNextBoundary(now) {
  const t = toMs(now);
  const d = new Date(t);
  const next = new Date(d.getFullYear(), d.getMonth(), d.getDate(), DAY_BOUNDARY_HOUR, 0, 0, 0);
  if (next.getTime() <= t) next.setDate(next.getDate() + 1);
  return next.getTime() - t;
}

// ---------------------------------------------------------------------------------------------
// Frequency model
// ---------------------------------------------------------------------------------------------

/** A frequency clamped to its limits; anything unreadable becomes once a day. */
export function normalizeFrequency(f) {
  if (!f || typeof f !== 'object' || !FREQ_LIMITS[f.kind]) return { kind: 'day', n: 1 };
  const { min, max } = FREQ_LIMITS[f.kind];
  const n = Math.round(Number(f.n));
  return { kind: f.kind, n: Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : min };
}

/**
 * The frequency log: entries { from, kind, n } sorted by `from`, the first game day the entry applies.
 * Values are clamped. Unreadable entries are skipped and the rest are kept; no readable entry means once a day.
 */
export function sanitizeFrequencyLog(raw) {
  if (!Array.isArray(raw)) return [];
  const byDay = new Map();
  for (const e of raw) {
    if (!e || typeof e !== 'object' || !FREQ_LIMITS[e.kind] || !isGameDay(e.from)) continue; // skip only the bad entry
    byDay.set(e.from, { from: e.from, ...normalizeFrequency(e) });
  }
  return [...byDay.values()].sort((a, b) => (a.from < b.from ? -1 : 1));
}

const prep = (log) => (Array.isArray(log) && log.length ? sanitizeFrequencyLog(log) : []);

/** The rule in force on a day, with the segment it covers: { rule, from, until } (until is the next entry's day). */
function segmentAt(log, day) {
  let rule = DEFAULT_FREQUENCY;
  let from = null;
  let until = null;
  for (const e of log) {
    if (e.from <= day) { rule = e; from = e.from; } else { until = e.from; break; }
  }
  return { rule, from, until };
}

/** The frequency in force on `now`, as { kind, n }. */
export function currentFrequency(log, now) {
  const { rule } = segmentAt(prep(log), gameDay(now));
  return { kind: rule.kind, n: rule.n };
}

/** A change that has not taken effect yet, as { from, kind, n }, or null. */
export function pendingChange(log, now) {
  const today = gameDay(now);
  return prep(log).find((e) => e.from > today) || null;
}

function periodAtPrepared(log, day) {
  const { rule, from, until } = segmentAt(log, day);
  let start = day;
  let end = day;
  let goal = rule.n;
  let grace;
  if (rule.kind === 'week') {
    // A week is always Sunday 4am to the next Sunday 4am. No stretching: a rhythm that starts after Sunday
    // (or is cut by a change) gets a shorter first week, and that week is a grace week.
    const sunday = addDays(day, -weekday(day));
    const saturday = addDays(sunday, 6);
    start = from && from > sunday ? from : sunday;
    end = saturday;
  } else if (rule.kind === 'days') {
    const idx = Math.floor(diffDays(from, day) / rule.n);
    start = addDays(from, idx * rule.n);
    end = addDays(start, rule.n - 1);
    goal = 1;
  }
  if (until && end >= until) end = addDays(until, -1);
  if (rule.kind === 'week') grace = start !== addDays(day, -weekday(day)) || end !== addDays(start, 6 - weekday(start));
  const out = { kind: rule.kind, n: rule.n, goal, start, end, length: diffDays(start, end) + 1 };
  if (grace !== undefined) out.grace = grace;
  return out;
}

/** The period that contains a game day: { kind, n, goal, start, end, length } (start and end are game days, inclusive). */
export function periodAt(log, day) {
  return periodAtPrepared(prep(log), day);
}

/**
 * The game day a frequency change made now takes effect: the start of the next period, so the old rule
 * finishes its current period. With no Press yet there is nothing to finish and it applies today.
 */
export function effectiveFrom(log, presses, now) {
  const today = gameDay(now);
  const live = prep(log).filter((e) => e.from <= today);
  if (!presses.some((d) => d <= today)) return today;
  return addDays(periodAtPrepared(live, today).end, 1);
}

/** The log after asking for a new frequency. A change not yet in effect is replaced; asking for the current one clears it. */
export function scheduleChange(log, freq, presses, now) {
  const f = normalizeFrequency(freq);
  const today = gameDay(now);
  const live = prep(log).filter((e) => e.from <= today);
  const active = segmentAt(live, today).rule;
  if (active.kind === f.kind && active.n === f.n) return live;
  const from = effectiveFrom(live, presses, now);
  return [...live.filter((e) => e.from < from), { from, kind: f.kind, n: f.n }];
}

// ---------------------------------------------------------------------------------------------
// Pressing
// ---------------------------------------------------------------------------------------------

const upTo = (presses, today) => presses.filter((d) => d <= today);

/** Presses counted toward a period's goal: n in a day for 'day', distinct days for the others, never above the goal. */
function countIn(p, days) {
  return Math.min(p.goal, p.kind === 'day' ? days.length : new Set(days).size);
}

/**
 * Where today's period stands: { kind, n, goal, count, done, canPress, todayCount, periodEnd, daysUntilBack }.
 * `daysUntilBack` is how many game days until the Button returns (0 while it is available).
 */
export function pressProgress(presses, now, log, _opts) {
  const today = gameDay(now);
  const p = periodAtPrepared(prep(log), today);
  const mine = upTo(presses, today).filter((d) => d >= p.start && d <= p.end);
  const todayCount = mine.filter((d) => d === today).length;
  const count = countIn(p, mine);
  const done = count >= p.goal;
  const can = !done && (p.kind === 'day' || todayCount === 0);
  const daysUntilBack = can ? 0 : (done ? diffDays(today, p.end) + 1 : 1);
  return { kind: p.kind, n: p.n, goal: p.goal, count, done, canPress: can, todayCount, periodEnd: p.end, daysUntilBack };
}

export function canPress(presses, now, log) {
  return pressProgress(presses, now, log).canPress;
}

/** Records a Press. A Press the period does not allow is ignored (same array returned). */
export function press(presses, now, log) {
  if (!canPress(presses, now, log)) return presses;
  return [...presses, gameDay(now)].sort();
}

// ---------------------------------------------------------------------------------------------
// Replay
// ---------------------------------------------------------------------------------------------

/**
 * Period-by-period replay from the first Press to today. The single source of truth for steps, world day,
 * rested periods and Regression. `steps` counts completed periods; `world` is the world day the art renders from.
 * `settled` is the last game day whose period is final (see settledThrough): a period that ended after it is still
 * open to a late log, so it counts no miss, no unmet week and no rest until it settles.
 */
function replay(days, today, log, settled) {
  const periods = [];
  let steps = 0;
  let world = 0;
  let misses = 0;
  let weekMiss = false;
  let longest = 0;
  let i = 0;
  let d = days[0];
  while (d <= today) {
    const p = periodAtPrepared(log, d);
    const mine = [];
    while (i < days.length && days[i] <= p.end) mine.push(days[i++]);
    const count = countIn(p, mine);
    const ended = p.end <= settled;
    const stepsBefore = steps;
    const worldBefore = world;
    // A full calendar week that ended short of its goal, partial or empty, resets steps and regresses one stage.
    const unmetWeek = p.kind === 'week' && ended && !p.grace && count < p.goal;
    if (unmetWeek) {
      world = Math.min(worldBefore, regressedStreak(worldBefore)); // the week's own gain goes with it
      steps = 0;
      misses += 1;
      weekMiss = true;
    } else if (count) {
      world += Math.floor((p.length * count) / p.goal);
      misses = 0;
      weekMiss = false;
      if (count >= p.goal) steps += 1;
    } else if (ended && p.kind !== 'week') {
      misses += 1;
      weekMiss = false;
      if (misses % REGRESS_EVERY_MISSES === 0) {
        const was = world;
        world = Math.min(world, regressedStreak(world));
        steps = was > 0 ? Math.min(steps, Math.max(steps > 0 ? 1 : 0, Math.round((steps * world) / was))) : steps;
      }
    }
    if (p.kind !== 'week') weekMiss = false;
    if (steps > longest) longest = steps;
    periods.push({ ...p, days: mine, count, done: count >= p.goal, ended, past: p.end < today, rested: p.kind === 'week' ? unmetWeek : ended && !count, stepsBefore, steps, world, misses, weekMiss });
    d = addDays(p.end, 1);
  }
  return periods;
}

/**
 * Per-day history for the Progress Chart: the most recent `days` game days, from the first Press to today.
 * Each entry is { day, pressed, streak, resting }; `streak` is the Streak (in steps) at the end of that day.
 * Entries add `partial: true` (some Presses, goal not yet met) or `free: true` (no Press was needed that day)
 * only when they apply, so a once-a-day history is unchanged.
 */
export function history(presses, now, days = 84, log, opts) {
  const today = gameDay(now);
  const list = upTo(presses, today).sort();
  if (!list.length) return [];
  const out = [];
  for (const p of replay(list, today, prep(log), settledThrough(now, opts && opts.type))) {
    const perDay = new Map();
    for (const d of p.days) perDay.set(d, (perDay.get(d) || 0) + 1);
    let seen = 0;
    const last = p.end < today ? p.end : today; // an open period has no cells for days not lived yet
    for (let d = p.start > list[0] ? p.start : list[0]; d <= last; d = addDays(d, 1)) {
      const here = perDay.get(d) || 0;
      if (here) seen += p.kind === 'day' ? here : 1;
      const reached = Math.min(p.goal, seen) >= p.goal;
      const entry = {
        day: d,
        pressed: here > 0 && (p.kind === 'day' ? reached : true),
        streak: d === last ? p.steps : p.stepsBefore + (reached ? 1 : 0),
        resting: p.rested,
      };
      if (here > 0 && p.kind === 'day' && !reached) entry.partial = true;
      if (p.kind !== 'day' && here === 0 && !p.rested && d < today) entry.free = true;
      out.push(entry);
    }
  }
  return out.slice(-days);
}

/**
 * One entry per period, from the first Press to today, for the Stats View. Read-only facts from the same replay that
 * `derive` and `history` use, so they cannot drift apart. Each entry is
 * { start, end, kind, n, goal, count, days, done, rested, grace, current, steps, stepsBefore, world, worldBefore }:
 * `days` are the game days with a Press, `rested` an ended period with a rested result, `grace` a weekly grace week,
 * `current` the period that holds today (still open), `steps` and `world` the values at the end of the period.
 * `unsettled: true` is added only to a past period still inside its late window (no result yet).
 */
export function periodHistory(presses, now, log, opts) {
  const today = gameDay(now);
  const list = upTo(presses, today).sort();
  if (!list.length) return [];
  let worldBefore = 0;
  return replay(list, today, prep(log), settledThrough(now, opts && opts.type)).map((p) => {
    const out = {
      start: p.start, end: p.end, kind: p.kind, n: p.n, goal: p.goal, count: p.count, days: p.days,
      done: p.done, rested: p.rested, grace: p.grace === true, current: !p.past,
      steps: p.steps, stepsBefore: p.stepsBefore, world: p.world, worldBefore,
    };
    if (!p.ended && p.past) out.unsettled = true;
    worldBefore = p.world;
    return out;
  });
}

/**
 * Everything the UI needs, derived only from press history, the frequency log and `now`.
 * `streak` is the world day the art and Stages use. `steps` is the number shown to the user: completed periods.
 * For a once-a-day habit they are the same number.
 */
export function derive(presses, now, log, opts) {
  const L = prep(log);
  const today = gameDay(now);
  const days = upTo(presses, today).sort();
  const seg = segmentAt(L, today);
  const pending = L.find((e) => e.from > today) || null;
  const cur = periodAtPrepared(L, today);
  const base = {
    today,
    hasPressed: false,
    pressedToday: false,
    streak: 0,
    steps: 0,
    longestStreak: 0,
    misses: 0,
    dimmed: false,
    regressed: false,
    totalPresses: 0,
    completionRate: 0,
    frequency: { kind: seg.rule.kind, n: seg.rule.n },
    pending,
    period: { kind: cur.kind, n: cur.n, goal: cur.goal, count: 0, start: cur.start, end: cur.end, done: false },
  };
  if (!days.length) return finish(base);

  const periods = replay(days, today, L, settledThrough(now, opts && opts.type));
  const last = periods[periods.length - 1];
  let longest = 0;
  for (const p of periods) if (p.steps > longest) longest = p.steps;
  // The open period joins the Completion Rate once it is done, and always when it is a single day (today).
  const countLast = !last.ended && (last.done || last.length === 1);
  // A past period still in its late window joins only once it is done; an empty one waits until it settles.
  const final = (p) => p.ended || (p.past && p.done);
  const denominator = periods.filter(final).length + (countLast ? 1 : 0);
  const completed = periods.filter((p) => p.done && (final(p) || (p === last && countLast))).length;
  return finish({
    ...base,
    hasPressed: true,
    pressedToday: days[days.length - 1] === today,
    streak: last.world,
    steps: last.steps,
    longestStreak: longest,
    misses: last.misses,
    dimmed: last.misses >= DIM_AFTER_MISSES,
    regressed: last.weekMiss || last.misses >= REGRESS_EVERY_MISSES,
    totalPresses: days.length,
    completionRate: denominator ? completed / denominator : 0,
    period: { kind: last.kind, n: last.n, goal: last.goal, count: last.count, start: last.start, end: last.end, done: last.done },
  });
}

function finish(s) {
  const stageIndex = stageIndexForStreak(s.streak);
  return {
    ...s,
    stageIndex,
    stage: STAGES[stageIndex],
    nextStage: STAGES[stageIndex + 1] || null,
  };
}

/** Every Milestone a Press crossed: the world day went from before.streak (exclusive) to after.streak (inclusive). */
export function milestonesCrossed(before, after) {
  return MILESTONES.filter((m) => m > before.streak && m <= after.streak);
}

/** The highest Milestone reached by a Press, or null. Compare derived states before and after. */
export function milestoneReached(before, after) {
  const crossed = milestonesCrossed(before, after);
  return crossed.length ? crossed[crossed.length - 1] : null;
}

/** The Milestone whose animation should play: the highest crossed by this Press that was not seen before, else null. */
export function milestoneToCelebrate(before, after, seenMilestones) {
  const unseen = milestonesCrossed(before, after).filter((m) => !seenMilestones.includes(m));
  return unseen.length ? unseen[unseen.length - 1] : null;
}

/** A Habit name must be non-empty after trimming; returns the trimmed name or null. */
export function cleanHabitName(raw) {
  const v = String(raw ?? '').trim();
  return v ? v : null;
}

/** Dev helper: consecutive press days giving `streak`, ending today or yesterday. */
export function syntheticPresses(streak, now, endToday = true) {
  const end = endToday ? gameDay(now) : addDays(gameDay(now), -1);
  const out = [];
  for (let i = streak - 1; i >= 0; i--) out.push(addDays(end, -i));
  return out;
}
