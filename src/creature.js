// Creature renderer: a thin layer over the element registry. A pure function of the Streak (and rested days).
// No clock, no Math.random.

import { renderLayers, burst, decayFor, dayFor, topColor, ambientAttrs, BURST_AT } from './scene.js';
import { DRAW, EXTRA, WALL_TOP, TINTS } from './creature-art.js';

const FLOOR = 214;

/** Top-of-wall color for a derived state, used to tint the browser chrome. */
export const creatureTopColor = (s) => topColor(WALL_TOP, TINTS, dayFor(s.streak));

/** How sleepy the room is: 0 awake, 1 yawning and dim, 2 curled up on the cushion, 3 asleep under a blanket by moonlight. */
export const restLevel = (misses) => {
  const m = Math.max(0, Math.floor(Number(misses) || 0));
  return m >= 3 ? 3 : m;
};

const path = (d, color, extra = '') => `<path d="${d}" fill="${color}"${extra}/>`;

// The creature curled into a ball on its cushion. It grows with the Streak the same way the standing creature does.
function sleepPose(day, level) {
  const R = day >= 30 ? 14 : day >= 14 ? 12 : 10;
  const cx = 202;
  const cy = 205 - R + 1;
  let out = '<g class="sleep">';
  if (day < 12) out += path('M186 205h32v9h-32z', '#6c8fb4');
  out += path(`M${cx - R} ${cy}a${R} ${R} 0 1 0 ${2 * R} 0a${R} ${R} 0 1 0 ${-2 * R} 0z`, '#e8963c');
  if (day >= 11) out += path(`M${cx - 7} ${cy - R + 3}l-3 -8l8 4zM${cx + 7} ${cy - R + 3}l3 -8l-8 4z`, '#e8963c');
  if (day >= 50) out += path(`M${cx - R + 1} ${cy}q-6 -2 -6 6q3 3 7 0zM${cx + R - 1} ${cy}q6 -2 6 6q-3 3 -7 0z`, '#e0a24a');
  if (day >= 75) out += path(`M${cx} ${cy - 7}l1.6 2.4l-1.6 2.4l-1.6 -2.4z`, '#fff0c8');
  out += `<path d="M${cx - 6} ${cy + 1}q2.5 2.5 5 0M${cx + 1} ${cy + 1}q2.5 2.5 5 0" fill="none" stroke="#26161e" stroke-width="1.2" stroke-linecap="round"/>`;
  out += `<path d="M${cx + R - 1} ${cy + R - 3}q-8 4 -${R + 2} 2" fill="none" stroke="#c9702a" stroke-width="3.4" stroke-linecap="round"/>`;
  // Keep every z inside the phone band (x 78-218).
  const zx = (dx) => Math.min(218, cx + R + dx);
  out += `<g class="zz"><text x="${zx(-2)}" y="${cy - R - 2}" font-size="7" fill="#dfe6ff" opacity=".85">z</text><text x="${zx(3)}" y="${cy - R - 9}" font-size="5.5" fill="#dfe6ff" opacity=".7">z</text><text x="${zx(6)}" y="${cy - R - 15}" font-size="4" fill="#dfe6ff" opacity=".55">z</text></g></g>`;
  if (level >= 3) {
    // The moonlit window only exists once the window element does (day 15).
    if (day >= 15) out += `<g class="moonlight">${path('M174 54h36v52h-36z', '#1c2552')}${path('M198 66a6 6 0 1 0 0.1 0z', '#fff3d0')}${path(`M174 108L${cx - R} ${cy - R}H${cx + R}L210 108z`, '#bcd0ff', ' opacity=".12"')}</g>`;
    out += `<g class="sleep-blanket">${path(`M${cx - R - 3} ${cy + 1}Q${cx} ${cy - 5} ${cx + R + 3} ${cy + 1}V${cy + R + 1}H${cx - R - 3}z`, '#8a5fa8')}<path d="M${cx - R - 3} ${cy + 6}Q${cx} ${cy} ${cx + R + 3} ${cy + 6}" fill="none" stroke="#b996d3" stroke-width="2"/></g>`;
  }
  return out;
}

/**
 * Render the Creature world as an SVG string.
 * @param s derive() output
 * @param presses press history (kept for the shared renderer signature; the world depends on the Streak)
 * @param uid unique suffix for SVG ids, so two renders can coexist
 * @param opts { justPressed, milestone, decayMisses, relax }
 */
export function renderCreature(s, presses, uid = 'c', opts = {}) {
  const misses = opts.decayMisses ?? s.misses;
  const dc = decayFor(misses);
  const am = ambientAttrs(s.streak, misses);
  const level = dc.opacity ? Math.max(1, restLevel(misses)) : 0;
  const day = dayFor(s.streak);
  const sleepy = level >= 2 && day >= 7;
  const cls = `creature${level ? ` rest-${level}` : ''}${sleepy ? ' sleepy' : ''}`;
  return `<svg class="${cls}"${am.rare} style="${am.vars}" viewBox="0 0 300 300" preserveAspectRatio="xMidYMax slice" role="img" aria-label="Your creature${level ? (level >= 2 ? ', sleeping and cozy' : ', yawning and sleepy') : ''}" xmlns="http://www.w3.org/2000/svg">` +
    `<defs><linearGradient id="wall-${uid}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${FLOOR}"><stop offset="0" stop-color="${WALL_TOP}"/><stop offset="1" stop-color="#4a3340"/></linearGradient>` +
    `<radialGradient id="cg-${uid}"><stop offset="0" stop-color="#ffd9a0" stop-opacity=".55"/><stop offset="1" stop-color="#ffd9a0" stop-opacity="0"/></radialGradient>` +
    `<filter id="blur-${uid}" x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation="3"/></filter></defs>` +
    `<rect x="-600" y="-600" width="1500" height="${600 + FLOOR}" fill="url(#wall-${uid})"/>` +
    `<rect x="-600" y="${FLOOR}" width="1500" height="700" fill="#2d1e27"/>` +
    renderLayers('creature', DRAW, s.streak, { ...opts, uid, wrap: { creature: 'crw' }, extra: EXTRA }) +
    (sleepy ? sleepPose(day, level) : '') +
    (opts.relax && opts.decayMisses && !opts.milestone ? burst('creature', 'wake', BURST_AT.creature[0], BURST_AT.creature[1]) : '') +
    `<rect class="decay" x="-600" y="-600" width="1500" height="1500" fill="#1a1030" style="opacity:${dc.opacity}"/></svg>`;
}
