// Browser-local persistence for habits (v3). Corrupt or missing data never throws.
// v3 shape: { habits: [ { id, theme, habit, presses, seenMilestones, frequencyLog?, type?, latePresses? } ], devOffsetDays }. List order is swipe order.
// `type` is written only for 'avoid' (no type means Do) and `latePresses` only when non-empty, so an old habit is stored exactly as before.
// Each record keeps the fields a v2 world had, byte for byte, and adds `id` and `theme`.
// When v3 is readable it wins entirely (even with no habits), so a deleted habit never returns from an older key.
// When it is missing or unreadable the legacy v1/v2 data is imported (storage.js) and v3 is written once.
// v1 and v2 are never rewritten, with one exception: deleting a habit purges its copy from them.
import { loadState as loadLegacy, sanitizeWorld, STORAGE_KEY_V1, STORAGE_KEY_V2 } from './storage.js';
import { WORLD_IDS } from './worlds.js';
import { MAX_HABITS, isTheme } from './habits.js';
import { sanitizeLatePresses } from './late.js';

export const STORAGE_KEY_V3 = 'habit-worlds-v3';

function defaultStore() {
  try {
    return globalThis.localStorage || null;
  } catch {
    return null;
  }
}

export const emptyState = () => ({ habits: [], devOffsetDays: 0 });

/** One saved habit, or null when it is unusable. */
export function sanitizeHabit(h) {
  if (!h || typeof h !== 'object' || typeof h.id !== 'string' || !/^[A-Za-z0-9_-]{1,40}$/.test(h.id) || !isTheme(h.theme)) return null;
  const w = sanitizeWorld(h);
  if (!w) return null;
  const out = { id: h.id, theme: h.theme, ...w };
  if (h.type === 'avoid') out.type = 'avoid';
  const late = sanitizeLatePresses(h.latePresses, w.presses);
  if (late.length) out.latePresses = late;
  return out;
}

function sanitizeList(list) {
  const seen = new Set();
  const out = [];
  for (const raw of list) {
    const h = sanitizeHabit(raw);
    if (!h || seen.has(h.id) || out.length >= MAX_HABITS) continue;
    seen.add(h.id);
    out.push(h);
  }
  return out;
}

function readV3(store) {
  try {
    const raw = store && store.getItem(STORAGE_KEY_V3);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object' || !Array.isArray(data.habits)) return null;
    return { habits: sanitizeList(data.habits), devOffsetDays: Number.isInteger(data.devOffsetDays) ? data.devOffsetDays : 0 };
  } catch {
    return null;
  }
}

const record = (h) => {
  const out = { id: h.id, theme: h.theme, habit: h.habit, presses: h.presses, seenMilestones: h.seenMilestones };
  if (Array.isArray(h.frequencyLog) && h.frequencyLog.length) out.frequencyLog = h.frequencyLog;
  if (h.type === 'avoid') out.type = 'avoid';
  if (Array.isArray(h.latePresses) && h.latePresses.length) out.latePresses = h.latePresses;
  return out;
};

function write(state, store) {
  try {
    if (!store) return false;
    store.setItem(STORAGE_KEY_V3, JSON.stringify({ habits: state.habits.map(record), devOffsetDays: state.devOffsetDays || 0 }));
    return true;
  } catch {
    return false;
  }
}

/** The legacy worlds as habits: garden, sky, creature in that order, skipping worlds that were never started. */
export function migrateLegacy(store) {
  const legacy = loadLegacy(store);
  const habits = WORLD_IDS.filter((id) => legacy.worlds[id]).map((id) => ({ id, theme: id, ...legacy.worlds[id] }));
  return { habits, devOffsetDays: legacy.devOffsetDays || 0 };
}

/** Always returns a state: v3 if readable, else the legacy import (written to v3 when it holds a habit), else empty. */
export function loadState(store = defaultStore()) {
  const v3 = readV3(store);
  if (v3) return v3;
  const state = migrateLegacy(store);
  if (state.habits.length) write(state, store);
  return state;
}

/** Writes one habit over the stored copy. Refuses a habit that is no longer stored, so a stale tab cannot bring it back. */
export function saveHabit(state, id, store = defaultStore()) {
  const mine = state.habits.find((h) => h.id === id);
  if (!mine) return false;
  const stored = readV3(store);
  if (!stored) return write(state, store); // nothing readable is stored: save everything we hold
  const i = stored.habits.findIndex((h) => h.id === id);
  if (i < 0) return false;
  stored.habits[i] = mine;
  stored.devOffsetDays = state.devOffsetDays;
  return write(stored, store);
}

/** Appends a new habit to the stored list. False when the list is full or the id exists. */
export function addHabit(state, habit, store = defaultStore()) {
  const stored = readV3(store) || { habits: [], devOffsetDays: 0 };
  if (stored.habits.length >= MAX_HABITS || stored.habits.some((h) => h.id === habit.id)) return false;
  stored.habits.push(habit);
  stored.devOffsetDays = state.devOffsetDays;
  return write(stored, store);
}

/** Removes a habit from v3 and purges its copy from the legacy keys. The only code that removes user data. */
export function deleteHabit(state, id, store = defaultStore()) {
  const base = readV3(store) || state;
  const ok = write({ habits: base.habits.filter((h) => h.id !== id), devOffsetDays: base.devOffsetDays }, store);
  if (!ok) return false;
  purgeLegacy(id, store);
  return true;
}

function purgeLegacy(id, store) {
  if (!WORLD_IDS.includes(id)) return;
  try {
    const raw = store.getItem(STORAGE_KEY_V2);
    if (raw) {
      const data = JSON.parse(raw);
      if (data && data.worlds && typeof data.worlds === 'object') {
        data.worlds[id] = null;
        store.setItem(STORAGE_KEY_V2, JSON.stringify(data));
      }
    }
  } catch { /* an unreadable legacy copy holds nothing to purge */ }
  try {
    if (id === 'garden') store.removeItem(STORAGE_KEY_V1);
  } catch { /* storage may refuse; the v3 copy is already gone */ }
}
