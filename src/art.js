// One habit's picture: the theme's renderer, seeded by the habit id, with the habit's look variant applied.
// A legacy habit (id equal to its theme) gets the identity variant and renders exactly as it always did.
import { renderGarden, gardenTopColor } from './garden.js';
import { renderSky, skyTopColor } from './sky.js';
import { renderCreature, creatureTopColor } from './creature.js';
import { variantFor, applyVariant, tintHex, hueDegrees } from './variant.js';

const RENDERERS = { garden: renderGarden, sky: renderSky, creature: renderCreature };
const TOP_COLORS = { garden: gardenTopColor, sky: skyTopColor, creature: creatureTopColor };
export const DEFAULT_TOP = { garden: '#8fb4d4', sky: '#0f1838', creature: '#34253a' };

/** The habit's world as an SVG string. `fx` holds the one-shot effects (press, milestone, decay, relax). */
export function renderHabitArt(habit, s, presses, fx = {}) {
  const svg = RENDERERS[habit.theme](s, presses, habit.id, { ...fx, seed: habit.id });
  return applyVariant(svg, habit.theme, variantFor(habit.id, habit.theme));
}

/** The browser-chrome color for a habit: the theme's sky color with the habit's tint, so the two match. */
export function habitTopColor(habit, s) {
  return tintHex(TOP_COLORS[habit.theme](s), hueDegrees(habit.theme, variantFor(habit.id, habit.theme)));
}

/** A still preview of a theme (world day 7) for the theme tiles. Its ids and seed never clash with a habit's slide. */
export function renderThemePreview(theme, s) {
  return RENDERERS[theme](s, [], `pv-${theme}`, { seed: theme });
}
