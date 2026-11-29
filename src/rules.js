// Pure rules for Habit Worlds. Nothing here reads the clock: `now` is always an argument.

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

const HOUR_MS = 3600 * 1000;
const pad = (n) => String(n).padStart(2, '0');

function toMs(now) {
  return now instanceof Date ? now.getTime() : Number(now);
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

/** Records a Press. A second Press in the same game day is ignored (same array returned). */
export function press(presses, now) {
  const today = gameDay(now);
  if (presses.includes(today)) return presses;
  return [...presses, today].sort();
}

export function canPress(presses, now) {
  return !presses.includes(gameDay(now));
}

/** Day-by-day replay from the first Press to `today`. The single source of truth for Streak, misses and Regression. */
function replay(days, today) {
  const pressed = new Set(days);
  const span = diffDays(days[0], today);
  const rows = [];
  let streak = 0;
  let misses = 0;
  for (let i = 0; i <= span; i++) {
    const d = addDays(days[0], i);
    const did = pressed.has(d);
    if (did) {
      streak += 1;
      misses = 0;
    } else if (d < today) {
      misses += 1;
      if (misses % REGRESS_EVERY_MISSES === 0) streak = regressedStreak(streak);
    }
    rows.push({ day: d, pressed: did, streak, misses, resting: !did && d < today });
  }
  return rows;
}

/**
 * Per-day history for the Progress Chart: the most recent `days` game days, from the first Press to today.
 * Each entry is { day, pressed, streak, resting }; `streak` is the Streak at the end of that day.
 */
export function history(presses, now, days = 84) {
  const today = gameDay(now);
  const list = [...new Set(presses.filter((d) => d <= today))].sort();
  if (!list.length) return [];
  return replay(list, today).slice(-days).map(({ day, pressed, streak, resting }) => ({ day, pressed, streak, resting }));
}

/** Everything the UI needs, derived only from press history and `now`. */
export function derive(presses, now) {
  const today = gameDay(now);
  const days = [...new Set(presses.filter((d) => d <= today))].sort();
  const base = {
    today,
    hasPressed: false,
    pressedToday: false,
    streak: 0,
    longestStreak: 0,
    misses: 0,
    dimmed: false,
    regressed: false,
    totalPresses: 0,
    completionRate: 0,
  };
  if (!days.length) return finish(base);

  const pressed = new Set(days);
  const span = diffDays(days[0], today);
  const rows = replay(days, today);
  let longest = 0;
  for (const r of rows) if (r.streak > longest) longest = r.streak;
  const streak = rows[rows.length - 1].streak;
  const misses = rows[rows.length - 1].misses;
  return finish({
    ...base,
    hasPressed: true,
    pressedToday: pressed.has(today),
    streak,
    longestStreak: longest,
    misses,
    dimmed: misses >= DIM_AFTER_MISSES,
    regressed: misses >= REGRESS_EVERY_MISSES,
    totalPresses: days.length,
    completionRate: days.length / (span + 1),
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

/** The Milestone reached by a Press, or null. Compare derived states before and after. */
export function milestoneReached(before, after) {
  if (after.streak > before.streak && MILESTONES.includes(after.streak)) return after.streak;
  return null;
}

/** The Milestone whose animation should play: reached by this Press and not seen before, else null. */
export function milestoneToCelebrate(before, after, seenMilestones) {
  const m = milestoneReached(before, after);
  return m !== null && !seenMilestones.includes(m) ? m : null;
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
