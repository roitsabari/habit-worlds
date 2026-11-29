// Browser-local persistence. Corrupt or missing data yields null (fresh onboarding), never a throw.

export const STORAGE_KEY = 'habit-worlds-v1';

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

export function load(store = defaultStore()) {
  try {
    const raw = store && store.getItem(STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object') return null;
    if (typeof data.habit !== 'string' || !data.habit.trim()) return null;
    if (!Array.isArray(data.presses)) return null;
    const seen = Array.isArray(data.seenMilestones)
      ? data.seenMilestones.filter((n) => Number.isInteger(n))
      : [];
    const offset = Number.isInteger(data.devOffsetDays) ? data.devOffsetDays : 0;
    return {
      habit: data.habit.trim(),
      presses: [...new Set(data.presses.filter(isDay))].sort(),
      seenMilestones: seen,
      devOffsetDays: offset,
    };
  } catch {
    return null;
  }
}

export function save(state, store = defaultStore()) {
  try {
    if (!store) return false;
    store.setItem(
      STORAGE_KEY,
      JSON.stringify({
        habit: state.habit,
        presses: state.presses,
        seenMilestones: state.seenMilestones,
        devOffsetDays: state.devOffsetDays || 0,
      }),
    );
    return true;
  } catch {
    return false;
  }
}
