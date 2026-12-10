// The habit model: pure functions over a list of habits. A habit is { id, theme, habit, presses, seenMilestones, frequencyLog?, type?, latePresses? }.
// `type` is 'avoid' for an Avoid habit and absent for a Do habit.
// `habit` is the name, as it has always been stored. Order in the list is the swipe order.
// No clock, no DOM, no Math.random: ids come from the `rand` the caller passes.

import { WORLD_IDS } from './worlds.js';
import { cleanHabitName, normalizeFrequency, scheduleChange } from './rules.js';
import { stepWord } from './frequency.js';
import { pickId } from './variant.js';

export const MAX_HABITS = 12;
export const THEMES = WORLD_IDS;
export const DOT_WINDOW = 7;

export const isTheme = (t) => THEMES.includes(t);

/** The theme to offer first: the one with the fewest habits (ties go in the order garden, sky, creature). */
export function defaultTheme(habits) {
  const count = (t) => habits.filter((h) => h.theme === t).length;
  return THEMES.reduce((best, t) => (count(t) < count(best) ? t : best), THEMES[0]);
}

/**
 * Adds a habit at the end of the list. Returns { habit, habits } or null when the list is full, the theme is unknown
 * or the name is blank. An Avoid habit is always once a day. The frequency starts today, because a new habit has no Press to finish first.
 */
export function createHabit(habits, { theme, name, frequency, now, rand, type }) {
  const clean = cleanHabitName(name);
  if (habits.length >= MAX_HABITS || !isTheme(theme) || !clean) return null;
  const habit = { id: pickId(theme, habits, rand), theme, habit: clean.slice(0, 40), presses: [], seenMilestones: [] };
  const avoid = type === 'avoid';
  const log = scheduleChange([], avoid ? { kind: 'day', n: 1 } : normalizeFrequency(frequency), [], now); // Avoid is once a day, always
  if (log.length) habit.frequencyLog = log;
  if (avoid) habit.type = 'avoid';
  return { habit, habits: [...habits, habit] };
}

/** The list without a habit, and the id to show next (the neighbor after it, else the one before, else null). */
export function removeHabit(habits, id) {
  const i = habits.findIndex((h) => h.id === id);
  if (i < 0) return { habits, next: null };
  const rest = habits.filter((h) => h.id !== id);
  return { habits: rest, next: rest.length ? rest[Math.min(i, rest.length - 1)].id : null };
}

const NOUN = { garden: 'garden', sky: 'night sky', creature: 'creature' };

/** The sentence of the Delete confirmation: names the habit and what is lost, in real numbers. */
export function deleteCopy(habit, s) {
  const steps = s && s.steps > 0 ? `, its streak of ${s.steps} ${stepWord(s.frequency, s.steps)}` : '';
  return `Delete ${habit.habit}? Its ${NOUN[habit.theme]}${steps} and all its history will be removed from this device. This can't be undone.`;
}

/**
 * The dots to draw for `count` habits with `active` showing: at most DOT_WINDOW, following the active one.
 * Returns [{ index, small }]; `small` marks an outer dot that has more habits beyond it.
 */
export function dotWindow(count, active) {
  if (count <= DOT_WINDOW) return Array.from({ length: count }, (_, index) => ({ index, small: false }));
  const half = Math.floor(DOT_WINDOW / 2);
  const start = Math.min(count - DOT_WINDOW, Math.max(0, active - half));
  return Array.from({ length: DOT_WINDOW }, (_, k) => {
    const index = start + k;
    return { index, small: (k === 0 && start > 0) || (k === DOT_WINDOW - 1 && start + DOT_WINDOW < count) };
  });
}

/** The label of a dot: the habit name and its place in the list. */
export const dotLabel = (habit, index, count) => `${habit.habit}, ${index + 1} of ${count}`;
