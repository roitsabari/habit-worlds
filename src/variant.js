// Look variants: how two habits of one theme differ. A variant is a mirror flip and a palette tint, both pure functions of
// the habit id, applied to the finished SVG markup. No clock, no Math.random, no CSS filter (animation cost is unchanged).
// Variant 0 is the identity: the legacy habits (ids equal to their theme) render exactly as they always did.

import { fnv } from './scene.js';

export const VARIANT_COUNT = 12; // 2 mirror states x 6 tint steps
const TINT_STEPS = [0, 1 / 3, -1 / 3, 2 / 3, -2 / 3, 1];
// The widest hue shift per theme, in degrees: the Garden stays green, the sky and the room may drift further.
const HUE_RANGE = { garden: 25, sky: 70, creature: 45 };

/** The variant of a habit: 0 (identity) for a legacy habit, 1 to 11 otherwise. */
export function variantFor(id, theme) {
  return id === theme ? 0 : 1 + (fnv(String(id)) % (VARIANT_COUNT - 1));
}

export const isMirrored = (variant) => variant % 2 === 1;

/** The hue shift of a variant for a theme, in degrees. */
export function hueDegrees(theme, variant) {
  return Math.round(TINT_STEPS[Math.floor(variant / 2)] * (HUE_RANGE[theme] || 0));
}

const clamp = (v) => Math.min(255, Math.max(0, Math.round(v)));

/** A hex color after the same hue rotation CSS `hue-rotate()` applies. Grays and white do not move. */
export function tintHex(hex, deg) {
  if (!deg) return hex;
  const h = hex.length === 4 ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}` : hex;
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const a = (deg * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const out = [
    (0.213 + c * 0.787 - s * 0.213) * r + (0.715 - c * 0.715 - s * 0.715) * g + (0.072 - c * 0.072 + s * 0.928) * b,
    (0.213 - c * 0.213 + s * 0.143) * r + (0.715 + c * 0.285 + s * 0.14) * g + (0.072 - c * 0.072 - s * 0.283) * b,
    (0.213 - c * 0.213 - s * 0.787) * r + (0.715 - c * 0.715 + s * 0.715) * g + (0.072 + c * 0.928 + s * 0.072) * b,
  ];
  return '#' + out.map((v) => clamp(v).toString(16).padStart(2, '0')).join('');
}

/** Rewrites every hex color literal in a markup string. */
export const tintMarkup = (svg, deg) => (deg ? svg.replace(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g, (m) => tintHex(m, deg)) : svg);

/**
 * Flips the whole scene about x = 150 (the middle of the 300-wide view box, which every layer is symmetric around).
 * Text is flipped back about its own start so a label never reads backwards.
 */
export function mirrorMarkup(svg) {
  const open = /^<svg(?:[^>"']|"[^"]*"|'[^']*')*>/.exec(svg)[0].length; // the opening tag, even with a ">" inside an attribute
  const close = svg.lastIndexOf('</svg>');
  const inner = svg.slice(open, close).replace(/<text x="([\d.]+)"/g, (m, x) => `<text transform="translate(${2 * Number(x)} 0) scale(-1 1)" x="${x}"`);
  return `${svg.slice(0, open)}<g transform="translate(300 0) scale(-1 1)">${inner}</g>${svg.slice(close)}`;
}

/** A finished SVG string for a theme, with the variant applied. Variant 0 returns it untouched. */
export function applyVariant(svg, theme, variant) {
  if (!variant) return svg;
  const tinted = tintMarkup(svg, hueDegrees(theme, variant));
  return isMirrored(variant) ? mirrorMarkup(tinted) : tinted;
}

/**
 * A new habit id (a letter and 7 base-36 characters) whose variant is not yet used by a habit of the theme.
 * `rand` returns a number in [0, 1). When every look is taken the least used one is chosen.
 */
export function pickId(theme, habits, rand) {
  const used = new Map();
  for (const h of habits) if (h.theme === theme) used.set(variantFor(h.id, theme), (used.get(variantFor(h.id, theme)) || 0) + 1);
  const taken = new Set(habits.map((h) => h.id));
  let best = null;
  for (let i = 0; i < 300; i++) {
    let id = 'h';
    for (let k = 0; k < 7; k++) id += Math.floor(rand() * 36).toString(36);
    if (taken.has(id)) continue;
    const n = used.get(variantFor(id, theme)) || 0;
    if (n === 0) return id;
    if (!best || n < best.n) best = { id, n };
  }
  return best ? best.id : `h${taken.size}${Math.floor(rand() * 1e6).toString(36)}`;
}
