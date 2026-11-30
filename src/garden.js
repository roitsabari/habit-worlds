// Garden renderer: a thin layer over the element registry. A pure function of the Streak (and rested days).
// No clock, no Math.random.

import { renderLayers, decayFor, dayFor, topColor, ambientAttrs } from './scene.js';
import { DRAW, TINTS, SKY_TOP } from './garden-art.js';

const G = 234;
const SHIFT = -22; // lifts the whole scene so the ground sits above the floating Button on tall phones

/** Top-of-sky color for a derived state, used to tint the browser chrome. */
export const gardenTopColor = (s) => topColor(SKY_TOP, TINTS, dayFor(s.streak));

/**
 * Render the Garden as an SVG string.
 * @param s derive() output
 * @param presses press history (kept for the shared renderer signature; the world depends on the Streak)
 * @param uid unique suffix for SVG ids, so two renders can coexist
 * @param opts { justPressed, milestone, decayMisses }
 */
export function renderGarden(s, presses, uid = 'g', opts = {}) {
  const dc = decayFor(opts.decayMisses ?? s.misses);
  const am = ambientAttrs(s.streak, opts.decayMisses ?? s.misses);
  return `<svg class="garden${dc.opacity ? ' dimmed' : ''}"${am.rare} viewBox="0 0 300 300" preserveAspectRatio="xMidYMax slice" role="img" aria-label="Your garden${dc.opacity ? ', resting and waiting for you' : ''}" xmlns="http://www.w3.org/2000/svg" style="--droop:${dc.droop}deg;${am.vars}">` +
    `<defs><linearGradient id="sky-${uid}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${G}"><stop offset="0" stop-color="${SKY_TOP}"/><stop offset="1" stop-color="#f6dcc0"/></linearGradient>` +
    `<radialGradient id="glow-${uid}"><stop offset="0" stop-color="#ffe3b0" stop-opacity=".9"/><stop offset="1" stop-color="#ffe3b0" stop-opacity="0"/></radialGradient></defs>` +
    `<g transform="translate(0 ${SHIFT})"><rect x="-600" y="-600" width="1500" height="${600 + G}" fill="url(#sky-${uid})"/>` +
    `<rect x="-600" y="${G}" width="1500" height="700" fill="#4a3626"/>` +
    renderLayers('garden', DRAW, s.streak, { ...opts, uid }) +
    `<rect class="decay" x="-600" y="-600" width="1500" height="1500" fill="#243046" style="opacity:${dc.opacity}"/></g></svg>`;
}
