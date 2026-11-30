// Night Sky drawings: one function per element in the progression table (scene.js).
// Key elements sit in x 80-220 (the band tall phones show); only background layers bleed past it.
// Stars are compound paths of zero-length round-capped strokes, so a whole field costs one node.

import { r1 } from './scene.js';

// The deepening tint is the only change to the sky top: [day, color, opacity].
export const SKY_TOP = '#0f1838';
export const TINTS = [[71, '#050a24', 0.22]];

const n = r1;
const ell = (x, y, rx, ry) => `M${n(x - rx)} ${n(y)}a${n(rx)} ${n(ry)} 0 1 0 ${n(2 * rx)} 0a${n(rx)} ${n(ry)} 0 1 0 ${n(-2 * rx)} 0z`;
const circ = (x, y, r) => ell(x, y, r, r);
const dots = (pts) => pts.map(([x, y]) => `M${n(x)} ${n(y)}h0`).join('');
const stroke = (d, color, w, extra = '') => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round"${extra}/>`;
const fill = (d, color, extra = '') => `<path d="${d}" fill="${color}"${extra}/>`;
const blur = (uid) => ` filter="url(#blur-${uid})"`;
const scatter = (rng, count, x0, x1, y0, y1) => Array.from({ length: count }, () => [x0 + rng() * (x1 - x0), y0 + rng() * (y1 - y0)]);

// The main stars of the first constellation.
const S0 = [130, 95];
const S1 = [112, 62];
const S2 = [176, 48];
const S3 = [150, 118];
const LINES = [[S1, S2], [S2, S3], [S3, S0]];
const MOON = [186, 86, 13];
const PLANET = [108, 150];
const PLANET2 = [165, 168];

const glowStar = ([x, y], r, delay = 0) =>
  `<circle cx="${x}" cy="${y}" r="${n(r * 3)}" fill="#cfd8ff" opacity=".2"/><circle class="star" style="animation-delay:${delay}s" cx="${x}" cy="${y}" r="${r}" fill="#fff"/>`;

// Lit part of the Moon for a fraction 0..1, lit from the right.
const lit = (f) => {
  const [cx, cy, r] = MOON;
  if (f >= 0.99) return circ(cx, cy, r);
  const rx = n(Math.abs(1 - 2 * f) * r);
  return `M${cx} ${cy - r}A${r} ${r} 0 0 1 ${cx} ${cy + r}A${rx} ${r} 0 0 ${f < 0.5 ? 0 : 1} ${cx} ${cy - r}z`;
};
const moonLit = (f) => fill(lit(f), '#fff3d0');
const lines = (list, color, w, op, extra = '') => stroke(list.map(([a, b]) => `M${a[0]} ${a[1]}L${b[0]} ${b[1]}`).join(''), color, w, ` opacity="${op}"${extra}`);
const shoot = (x, y, delay, dur) => `<path class="shoot" d="M${x} ${y}l-18 -7" stroke="#fff" stroke-width="1.4" stroke-linecap="round" fill="none" style="animation-delay:${delay}s;animation-duration:${dur}s"/>`;
const meteors = (list, delay) => `<path class="meteor" d="${list.map(([x, y]) => `M${x} ${y}l-14 -6`).join('')}" stroke="#dfe8ff" stroke-width="1.3" stroke-linecap="round" fill="none" style="animation-delay:${delay}s"/>`;
// A soft aurora ribbon along the horizon, y is its top edge.
const ribbon = (uid, y, th, color, op, live = false) => `${live ? `<g class="aurora" style="animation-delay:${n(op * 10)}s">` : ''}<path d="M-600 ${y}Q-300 ${y - 18} 0 ${y + 4}T150 ${y - 6}T300 ${y + 2}T600 ${y - 8}V${y - 8 + th}H-600z" fill="${color}" opacity="${op}"${blur(uid)}/>${live ? '</g>' : ''}`;
const arms = (cx, cy, k) => [0, Math.PI].map((a0) => {
  let d = '';
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const a = a0 + t * 4;
    const r = 3 + t * 34 * k;
    d += `${i ? 'L' : 'M'}${n(cx + Math.cos(a) * r)} ${n(cy + Math.sin(a) * r * 0.5)}`;
  }
  return d;
}).join('');

export const DRAW = {
  // Day 0
  haze: ({ uid }) => `<ellipse cx="150" cy="248" rx="190" ry="30" fill="#6f84e8" opacity=".22"${blur(uid)}/>`,
  star0: () => `<circle cx="${S0[0]}" cy="${S0[1]}" r="1.3" fill="#fff" opacity=".3"/>`,

  // Days 1-7
  star1: () => glowStar(S1, 2.2, 0),
  star2: () => glowStar(S2, 2.4, 1.1),
  haze2: ({ uid }) => `<ellipse cx="150" cy="246" rx="150" ry="20" fill="#9fb0ff" opacity=".24"${blur(uid)}/>`,
  star3: () => glowStar(S3, 2.1, 2.2),
  dust: ({ rng }) => stroke(dots(scatter(rng, 26, 70, 230, 8, 200)), '#fff', 1, ' opacity=".55"'),
  cluster1: () => stroke(dots([[200, 30], [208, 36], [214, 28], [205, 44], [212, 42], [198, 40]]), '#e6ebff', 1.8),
  nebula: ({ uid }) => `<ellipse cx="104" cy="188" rx="40" ry="16" fill="#8a5ae0" opacity=".28"${blur(uid)}/>`,
  shoot1: () => shoot(124, 40, 2, 16),
  constellation: () => LINES.map(([a, b], i) => `<path class="cline" d="M${a[0]} ${a[1]}L${b[0]} ${b[1]}" stroke="#cfd8ff" stroke-width=".8" opacity=".7" fill="none" style="animation-delay:${i * 0.5}s"/>`).join(''),

  // Days 8-14
  moon: () => fill(circ(MOON[0], MOON[1], MOON[2]), '#e8ecff', ' opacity=".12"') + moonLit(0.15),
  'moon-climb': () => moonLit(0.3),
  'star-colors': () => fill(circ(...S1, 4.4) + circ(...S3, 4.2), '#7fb2ff', ' opacity=".5"') + fill(circ(...S2, 4.4), '#ffc46b', ' opacity=".5"'),
  cluster2: () => stroke(dots([[96, 40], [104, 32], [90, 30], [100, 46], [110, 40]]), '#e6ebff', 1.8),
  planet: () => `<circle cx="${PLANET[0]}" cy="${PLANET[1]}" r="3.6" fill="#c9a27e"/>`,
  'planet-glow': () => `<circle cx="${PLANET[0]}" cy="${PLANET[1]}" r="8" fill="#ffd7a8" opacity=".22"/>`,
  orbit: () => `<circle cx="${PLANET[0]}" cy="${PLANET[1]}" r="15" fill="none" stroke="#9fb0ff" stroke-width=".7" opacity=".4"/>` +
    `<g class="orbit" style="transform-origin:${PLANET[0]}px ${PLANET[1]}px"><circle cx="${PLANET[0] + 15}" cy="${PLANET[1]}" r="1.7" fill="#fff"/></g>`,

  // Days 15-30
  'moon-half': () => moonLit(0.5),
  nebula2: ({ uid }) => `<ellipse cx="130" cy="206" rx="30" ry="12" fill="#3fb6c8" opacity=".22"${blur(uid)}/>`,
  'stars-more': () => stroke(dots([[92, 92], [200, 112], [166, 150]]), '#fff', 1.8),
  'dust-band': ({ uid }) => `<g class="drift"><ellipse cx="150" cy="130" rx="140" ry="10" transform="rotate(-22 150 130)" fill="#b9c4ff" opacity=".1"${blur(uid)}/></g>`,
  shoot2: () => shoot(196, 128, 6, 18),
  'constellation-bright': () => lines(LINES, '#fff', 1, 0.5) +
    `<text x="${S1[0] - 4}" y="${S1[1] - 5}" fill="#cfd8ff" font-size="5" opacity=".75">Vega</text><text x="${S2[0] - 2}" y="${S2[1] - 5}" fill="#cfd8ff" font-size="5" opacity=".75">Lyra</text>`,
  'moon-gibbous': () => moonLit(0.75),
  planet2: () => `<circle cx="${PLANET2[0]}" cy="${PLANET2[1]}" r="2.4" fill="#7fd0c0"/>`,
  'twinkle-rhythm': () => stroke(dots([S1, S3]), '#fff', 2.6, ' class="star" style="animation-duration:2.3s"') + stroke(dots([S2, [200, 30], [96, 40]]), '#fff', 2.2, ' class="star" style="animation-duration:5.7s;animation-delay:-2s"'),
  'nebula-bright': ({ uid }) => `<ellipse cx="104" cy="188" rx="34" ry="13" fill="#b48cff" opacity=".22"${blur(uid)}/>`,
  wisp: ({ uid }) => `<g class="drift"><path d="M70 100q40 -14 90 -4t70 -6" fill="none" stroke="#dfe6ff" stroke-width="5" opacity=".14"${blur(uid)}/></g>`,
  'moon-near-full': () => moonLit(0.92),
  satellite: () => '<g class="sat"><circle cx="70" cy="24" r="1" fill="#fff"/></g>',
  constellation2: () => stroke('M88 110L100 128L118 120', '#cfd8ff', 0.8, ' opacity=".6"') + stroke(dots([[88, 110], [100, 128], [118, 120]]), '#fff', 2),
  'moon-full': ({ uid }) => fill(circ(MOON[0], MOON[1], MOON[2]), '#fff3d0') + `<circle cx="${MOON[0]}" cy="${MOON[1]}" r="22" fill="#dfe6ff" opacity=".16"${blur(uid)}/>`,
  'shoot-pair': () => `<path class="shoot" d="M150 30l-18 -7M100 70l-18 -7" stroke="#fff" stroke-width="1.4" stroke-linecap="round" fill="none" style="animation-delay:1s;animation-duration:9s"/>`,
  'halo-flare': () => `<g class="breathe"><circle cx="${MOON[0]}" cy="${MOON[1]}" r="30" fill="none" stroke="#fff3d0" stroke-width="2" opacity=".25"/></g>`,

  // Days 31-49
  'planet-ring': () => `<ellipse cx="${PLANET2[0]}" cy="${PLANET2[1]}" rx="7" ry="2" transform="rotate(-20 ${PLANET2[0]} ${PLANET2[1]})" fill="none" stroke="#cfeede" stroke-width=".8"/>`,
  cluster3: () => stroke(dots([[212, 118], [204, 124], [216, 128], [208, 134]]), '#e6ebff', 1.8),
  'nebula-spread': ({ uid }) => `<ellipse cx="150" cy="196" rx="70" ry="20" fill="#8a5ae0" opacity=".15"${blur(uid)}/>`,
  'comet-far': () => '<g class="drift"><circle cx="214" cy="170" r="1.6" fill="#bfeaff"/></g>',
  'moon-cycle': () => stroke(dots([[100, 216], [112, 216], [124, 216], [136, 216]]), '#fff3d0', 5, ' opacity=".28"') + stroke(dots([[112, 216], [124, 216], [136, 216]]), '#fff3d0', 3.4, ' opacity=".6"'),
  'star-colors2': () => stroke(dots([[208, 36], [205, 44], [212, 42]]), '#7fb2ff', 3, ' opacity=".5"') + stroke(dots([[96, 40], [104, 32]]), '#ffc46b', 3, ' opacity=".5"'),
  planet3: () => '<circle cx="190" cy="160" r="3" fill="#d68a6e"/>',
  'orbit-bright': () => stroke(circ(...PLANET, 15) + circ(...PLANET2, 11), '#cfd8ff', 0.7, ' opacity=".6"'),
  'aurora-hint': ({ uid }) => ribbon(uid, 226, 14, '#4be3a0', 0.18),
  'constellation-bright2': () => lines(LINES, '#fff', 1.2, 0.6),

  // Day 50 to 74
  comet: () => `<g class="comet">${stroke('M0 0q-30 -2 -60 3', '#bfeaff', 2.4, ' opacity=".6"')}<circle r="2.2" fill="#fff"/></g>`,
  'constellation3-close': () => stroke('M88 110L118 120', '#cfd8ff', 0.8, ' opacity=".6"') + stroke(dots([[94, 118], [108, 126]]), '#fff', 1.8),
  'comet-linger': () => `<g class="comet" style="animation-delay:-4s">${stroke('M0 0q-60 -4 -110 6', '#bfeaff', 1.6, ' opacity=".25"')}</g>`,
  'nebula-fill': ({ uid }) => `<ellipse cx="150" cy="160" rx="90" ry="40" fill="#6a63e0" opacity=".2"${blur(uid)}/>`,
  'stars-multiply': ({ rng }) => stroke(dots(scatter(rng, 16, 80, 220, 6, 205)), '#fff', 1.4, ' opacity=".8"'),
  'aurora-grow': ({ uid }) => ribbon(uid, 212, 16, '#7be3ff', 0.2),
  constellation4: () => stroke('M200 150L214 168L196 182', '#cfd8ff', 0.8, ' opacity=".6"') + stroke(dots([[200, 150], [214, 168], [196, 182]]), '#fff', 2),
  'halo-wide': () => `<circle cx="${MOON[0]}" cy="${MOON[1]}" r="36" fill="none" stroke="#fff3d0" stroke-width="1.4" opacity=".18"/>`,
  'sky-deepens': () => `<rect x="-600" y="-600" width="1500" height="900" fill="${TINTS[0][1]}" opacity="${TINTS[0][2]}"/>`,
  'milky-dust': ({ uid }) => `<g class="drift"><ellipse cx="150" cy="112" rx="150" ry="14" transform="rotate(-28 150 112)" fill="#c8d2ff" opacity=".14"${blur(uid)}/></g>`,

  'bright-stars': () => stroke(dots([[96, 76], [140, 36], [196, 100], [120, 168]]), '#fff', 2.4),
  cluster4: () => stroke(dots([[92, 196], [100, 204], [108, 196], [98, 212]]), '#e6ebff', 1.8),
  'galaxy-dust': ({ uid }) => `<ellipse cx="150" cy="176" rx="60" ry="22" transform="rotate(-20 150 176)" fill="#9a8cff" opacity=".12"${blur(uid)}/>`,
  'star-colors3': () => stroke(dots([[92, 92], [200, 112]]), '#7fb2ff', 3.2, ' opacity=".5"') + stroke(dots([[166, 150]]), '#ffc46b', 3.2, ' opacity=".5"'),
  'planet2-glow': () => `<circle cx="${PLANET2[0]}" cy="${PLANET2[1]}" r="6" fill="#7fd0c0" opacity=".2"/>`,

  // Days 75-100
  meteors: () => meteors([[80, 40], [200, 60]], 0),
  'aurora-faint': ({ uid }) => ribbon(uid, 232, 12, '#5fe3b0', 0.14),
  meteors2: () => meteors([[100, 80], [212, 96]], 4.4),
  'galaxy-core': ({ uid }) => `<ellipse cx="150" cy="176" rx="24" ry="12" transform="rotate(-20 150 176)" fill="#ffe9b0" opacity=".26"${blur(uid)}/>`,
  'galaxy-spiral': ({ uid }) => `<g class="spin" style="transform-origin:150px 176px">${stroke(arms(150, 176, 0.8), '#b9a6ff', 4, ` opacity=".35"${blur(uid)}`)}</g>`,
  'aurora-colors': ({ uid }) => ribbon(uid, 218, 14, '#c08cff', 0.2),
  'stars-thicken': ({ rng }) => stroke(dots(scatter(rng, 18, 80, 220, 6, 205)), '#fff', 1.3, ' opacity=".8"'),
  galaxy: ({ uid }) => `<g class="spin" style="transform-origin:150px 176px">${stroke(arms(150, 176, 1), '#d8c6ff', 5, ` opacity=".55"${blur(uid)}`)}<circle cx="150" cy="176" r="6" fill="#fff3d0" opacity=".9"${blur(uid)}/></g>`,
  'aurora-full': ({ uid }) => ribbon(uid, 200, 22, '#4be3a0', 0.3, true) + ribbon(uid, 224, 14, '#9a7bff', 0.24, true),
};
