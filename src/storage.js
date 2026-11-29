// Browser-local persistence. Corrupt or missing data never throws.
// v2 shape: { worlds: { garden, sky, creature }, devOffsetDays }, each world { habit, presses, seenMilestones } or null.
// A store saved before a world existed has no key for it and loads that world as not started.
// v1 (a single habit) is imported on load and its key is never written or deleted.
import { WORLD_IDS } from './worlds.js';

export const STORAGE_KEY = 'habit-worlds-v1'; // legacy v1 key, read-only for the app
export const STORAGE_KEY_V1 = STORAGE_KEY;
export const STORAGE_KEY_V2 = 'habit-worlds-v2';

const isDay = (s) => {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  if (y < 1970) return false;
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
};

function defaultStore() {
  try {
    return globalThis.localStorage || null;
  } catch {
    return null;
  }
}

export function emptyState() {
  const worlds = {};
  for (const id of WORLD_IDS) worlds[id] = null;
  return { worlds, devOffsetDays: 0 };
}

/** One world's saved record, or null when it is missing or unusable. */
export function sanitizeWorld(w) {
  if (!w || typeof w !== 'object') return null;
  if (typeof w.habit !== 'string' || !w.habit.trim()) return null;
  if (!Array.isArray(w.presses)) return null;
  return {
    habit: w.habit.trim(),
    presses: [...new Set(w.presses.filter(isDay))].sort(),
    seenMilestones: Array.isArray(w.seenMilestones) ? w.seenMilestones.filter((n) => Number.isInteger(n)) : [],
  };
}

/** Reads the v1 record and returns a v2 state with the Garden filled in, or null if there is no usable v1. */
export function migrateV1(store = defaultStore()) {
  try {
    const raw = store && store.getItem(STORAGE_KEY_V1);
    if (!raw) return null;
    const data = JSON.parse(raw);
    const garden = sanitizeWorld(data);
    if (!garden) return null;
    const state = emptyState();
    state.worlds.garden = garden;
    state.devOffsetDays = Number.isInteger(data.devOffsetDays) ? data.devOffsetDays : 0;
    return state;
  } catch {
    return null;
  }
}

function loadV2(store) {
  try {
    const raw = store && store.getItem(STORAGE_KEY_V2);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object' || !data.worlds || typeof data.worlds !== 'object') return null;
    const state = emptyState();
    for (const id of WORLD_IDS) state.worlds[id] = sanitizeWorld(data.worlds[id]);
    state.devOffsetDays = Number.isInteger(data.devOffsetDays) ? data.devOffsetDays : 0;
    return state;
  } catch {
    return null;
  }
}

/** Always returns a state: v2 if readable, else the v1 import, else empty. */
export function loadState(store = defaultStore()) {
  const v2 = loadV2(store);
  const v1 = migrateV1(store);
  if (!v2) return v1 || emptyState();
  if (!v2.worlds.garden && v1) v2.worlds.garden = v1.worlds.garden; // v1 key is only read, never touched
  return v2;
}

export function saveState(state, store = defaultStore()) {
  try {
    if (!store) return false;
    const worlds = {};
    for (const id of WORLD_IDS) {
      const w = state.worlds[id];
      worlds[id] = w ? { habit: w.habit, presses: w.presses, seenMilestones: w.seenMilestones } : null;
    }
    store.setItem(STORAGE_KEY_V2, JSON.stringify({ worlds, devOffsetDays: state.devOffsetDays || 0 }));
    return true;
  } catch {
    return false;
  }
}

/** Writes one world over the stored copy, leaving the other world as stored. */
export function saveWorld(state, id, store = defaultStore()) {
  const stored = loadState(store);
  stored.worlds[id] = state.worlds[id];
  stored.devOffsetDays = state.devOffsetDays;
  return saveState(stored, store);
}

// Legacy v1 single-habit API, kept for compatibility. The app only reads v1 through migrateV1.
export function load(store = defaultStore()) {
  try {
    const raw = store && store.getItem(STORAGE_KEY_V1);
    if (!raw) return null;
    const data = JSON.parse(raw);
    const w = sanitizeWorld(data);
    if (!w) return null;
    return { ...w, devOffsetDays: Number.isInteger(data.devOffsetDays) ? data.devOffsetDays : 0 };
  } catch {
    return null;
  }
}

export function save(state, store = defaultStore()) {
  try {
    if (!store) return false;
    store.setItem(STORAGE_KEY_V1, JSON.stringify({ habit: state.habit, presses: state.presses, seenMilestones: state.seenMilestones, devOffsetDays: state.devOffsetDays || 0 }));
    return true;
  } catch {
    return false;
  }
}
