// Night Sky renderer: a thin layer over the element registry. A pure function of the Streak (and rested days).
// No clock, no Math.random.

import { renderLayers, decayFor, dayFor, topColor, ambientAttrs } from './scene.js';
import { DRAW, SKY_TOP, TINTS } from './sky-art.js';

/** Top-of-sky color for a derived state, used to tint the browser chrome. */
export const skyTopColor = (s) => topColor(SKY_TOP, TINTS, dayFor(s.streak));

/**
 * Render the Night Sky as an SVG string.
 * @param s derive() output
 * @param presses press history (kept for the shared renderer signature; the world depends on the Streak)
 * @param uid unique suffix for SVG ids, so two renders can coexist
 * @param opts { justPressed, milestone, decayMisses }
 */
export function renderSky(s, presses, uid = 's', opts = {}) {
  const dc = decayFor(opts.decayMisses ?? s.misses);
  const am = ambientAttrs(s.streak, opts.decayMisses ?? s.misses);
  return `<svg class="sky${dc.opacity ? ' dimmed' : ''}"${am.rare} style="${am.vars}" viewBox="0 0 300 300" preserveAspectRatio="xMidYMax slice" role="img" aria-label="Your night sky${dc.opacity ? ', clouds drifting in' : ''}" xmlns="http://www.w3.org/2000/svg">` +
    `<defs><linearGradient id="sky-${uid}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="250"><stop offset="0" stop-color="${SKY_TOP}"/><stop offset="1" stop-color="#2c3f80"/></linearGradient>` +
    `<filter id="blur-${uid}" x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation="6"/></filter></defs>` +
    '<rect x="-600" y="-600" width="1500" height="1500" fill="url(#sky-' + uid + ')"/>' +
    '<path d="M-600 300V256Q-300 240 -100 252Q60 238 150 250T400 242Q650 236 900 254V300z" fill="#0a1030"/>' +
    renderLayers('sky', DRAW, s.streak, { ...opts, uid }) +
    `<g class="decay-clouds" style="opacity:${dc.clouds}"><path d="M60 70q30 -14 60 0q20 -10 40 0q30 -6 50 8q30 -4 50 6H40q-10 -8 20 -14z" fill="#9aa6d8" opacity=".5"/></g>` +
    `<rect class="decay" x="-600" y="-600" width="1500" height="1500" fill="#050a24" style="opacity:${dc.opacity}"/></svg>`;
}
