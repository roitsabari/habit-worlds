// Avoid habits: a habit about not doing something. The ritual is a check-in about yesterday each morning; from 20:00 the
// habit can also confirm today. Pure: no DOM, no storage, no clock.

import { gameDay, addDays } from './rules.js';

export const EVENING_HOUR = 20;

const toMs = (now) => (now instanceof Date ? now.getTime() : Number(now));

/** True from 20:00 until the Day Boundary: the evening of the current game day. */
export function isEvening(now) {
  const h = new Date(toMs(now)).getHours();
  return h >= EVENING_HOUR || h < 4;
}

/**
 * What the one button does now: { kind: 'yesterday' | 'today', day } or null. One button shows at a time:
 * yesterday's check-in first (until the Day Boundary after), then today's from 20:00. Yesterday is offered only when
 * the habit has a first Press on or before it, so a brand-new habit never back-dates.
 */
export function checkInTarget(presses, now) {
  const today = gameDay(now);
  const day = addDays(today, -1);
  const mine = presses.filter((d) => d <= today);
  if (mine.length && mine.reduce((a, b) => (a < b ? a : b)) <= day && !mine.includes(day)) return { kind: 'yesterday', day };
  if (isEvening(now) && !mine.includes(today)) return { kind: 'today', day: today };
  return null;
}

/** All Avoid copy in one place. Warm: nothing here blames. */
export function avoidCopy(name) {
  return {
    buttonYesterday: 'Yes, I kept it',
    buttonToday: 'Confirm today',
    promptYesterday: `Yesterday: did you keep to ${name}?`,
    promptToday: `Today: have you kept to ${name}?`,
    done: 'Checked in',
    waiting: 'Check in this evening',
  };
}

/** The button label and prompt for the current moment: { label, prompt, available, target }. */
export function checkInView(presses, now, name) {
  const c = avoidCopy(name);
  const target = checkInTarget(presses, now);
  if (target) {
    const y = target.kind === 'yesterday';
    return { label: y ? c.buttonYesterday : c.buttonToday, prompt: y ? c.promptYesterday : c.promptToday, available: true, target };
  }
  const today = gameDay(now);
  const answered = presses.includes(today) || presses.includes(addDays(today, -1));
  return { label: answered ? c.done : c.waiting, prompt: '', available: false, target: null };
}

/** The Presses with one more on `day` (an Avoid check-in is a normal Press). Unchanged when the day already has one. */
export const pressOn = (presses, day) => (presses.includes(day) ? presses : [...presses, day].sort());
