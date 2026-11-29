// Garden drawings: one function per element in the progression table (scene.js).
// Coordinates are in the 300x300 viewBox, ground (soil top) at y 234; the renderer lifts the scene as a whole.
// Key elements sit in x 80-220 (the band tall phones show); only background layers bleed past it.
// Each drawing is compact: compound paths, no random, no clock. `rng` is seeded by world + element day.

import { r1 } from './scene.js';

// Full-screen tints: [day, color, opacity]. The renderer blends them to find the sky-top color.
export const TINTS = [[50, '#ff9a3c', 0.1], [71, '#8a4a7a', 0.12], [74, '#3a2a5a', 0.08], [75, '#ffb347', 0.1]];
export const SKY_TOP = '#8fb4d4';
const tintRect = (i) => `<rect x="-600" y="-600" width="1500" height="1200" fill="${TINTS[i][1]}" opacity="${TINTS[i][2]}"/>`;

const G = 234;
const C = { leaf: '#4f9a4a', leaf2: '#74c25f', stem: '#3f8441', dark: '#2f6b34', soil: '#4a3626', petal: '#f6a5c0', sun: '#ffd45e' };

const n = r1;
const ell = (x, y, rx, ry) => `M${n(x - rx)} ${n(y)}a${n(rx)} ${n(ry)} 0 1 0 ${n(2 * rx)} 0a${n(rx)} ${n(ry)} 0 1 0 ${n(-2 * rx)} 0z`;
const circ = (x, y, r) => ell(x, y, r, r);
const dots = (pts) => pts.map(([x, y]) => `M${n(x)} ${n(y)}h0`).join('');
const leafD = (x, y, len, ang) => {
  const a = (ang * Math.PI) / 180;
  const tx = x + Math.sin(a) * len;
  const ty = y - Math.cos(a) * len;
  const px = Math.cos(a) * len * 0.28;
  const py = Math.sin(a) * len * 0.28;
  const mx = (x + tx) / 2;
  const my = (y + ty) / 2;
  return `M${n(x)} ${n(y)}Q${n(mx + px)} ${n(my + py)} ${n(tx)} ${n(ty)}Q${n(mx - px)} ${n(my - py)} ${n(x)} ${n(y)}z`;
};
const tuft = (x, y, s) => `M${x} ${y}q${n(-s * 0.3)} ${n(-s * 0.6)} ${n(-s * 0.7)} ${-s}M${x} ${y}q${n(s * 0.1)} ${n(-s * 0.7)} ${n(s * 0.1)} ${n(-s * 1.2)}M${x} ${y}q${n(s * 0.3)} ${n(-s * 0.6)} ${n(s * 0.8)} ${n(-s * 0.9)}`;
const bloomD = (x, y, r) => [0, 1, 2, 3, 4].map((i) => {
  const a = (i / 5) * Math.PI * 2;
  return circ(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.72);
}).join('');
const stroke = (d, color, w, extra = '') => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round"${extra}/>`;
const fill = (d, color, extra = '') => `<path d="${d}" fill="${color}"${extra}/>`;
const wings = (x, y, s) => `${ell(x - s, y - s * 0.3, s, s * 0.7)}${ell(x + s, y - s * 0.3, s, s * 0.7)}${ell(x - s * 0.8, y + s * 0.6, s * 0.7, s * 0.5)}${ell(x + s * 0.8, y + s * 0.6, s * 0.7, s * 0.5)}`;
const butterfly = (x, y, color, spin) => `<g class="flutter" style="animation-delay:${spin}s">${fill(wings(x, y, 3.6), color, ' stroke="#fff" stroke-width=".4"')}${stroke(`M${x} ${y - 3}v6`, '#3b2d27', 1.2)}</g>`;

// Shared places, so later elements land on earlier ones (fruit on the tree, moss on the pebbles).
const FRUIT = [[190, 176], [203, 184], [196, 192], [208, 172], [185, 188]];
const PEBBLES = [[98, 242, 4.5, 2.6], [184, 246, 5, 3], [112, 249, 3.4, 2.1], [200, 243, 3.6, 2.3]];
const CROWN = [[150, 168], [138, 178], [162, 178], [144, 190], [158, 190]];

export const DRAW = {
  // Day 0
  soil: ({ rng }) => {
    const pts = [];
    for (let i = 0; i < 46; i++) pts.push([80 + rng() * 140, G + 5 + rng() * 60]);
    const lines = [0, 1, 2, 3, 4, 5].map((i) => `M${n(80 + rng() * 120)} ${G + 12 + i * 9}h${n(8 + rng() * 14)}`).join('');
    return stroke(dots(pts) + lines, '#2f2218', 2.1, ' opacity=".7"');
  },
  mound: () => fill(`M126 ${G + 3}Q150 ${G - 20} 174 ${G + 3}z`, '#5a432f'),
  dawn: ({ uid }) => `<circle cx="150" cy="${G + 2}" r="120" fill="url(#glow-${uid})" opacity=".75"/>`,

  // Days 1-7
  sprout: () => stroke(`M150 ${G}V${G - 15}`, C.stem, 2.4) + fill(leafD(150, G - 13, 15, -62) + leafD(150, G - 13, 15, 62), C.leaf),
  dew: () => `<circle cx="141" cy="${G - 19}" r="1.9" fill="#e9fbff" stroke="#8fd0ea" stroke-width=".6"/>`,
  beam: () => `<path d="M190 -40L236 -40L174 ${G + 2}L136 ${G + 2}z" fill="#fff" opacity=".14"/>`,
  stem2: () => stroke(`M150 ${G - 15}V${G - 34}`, C.stem, 2.4) + fill(leafD(150, G - 26, 17, -58) + leafD(150, G - 26, 17, 58), C.leaf2),
  'tufts-left': () => stroke(tuft(88, G + 2, 10) + tuft(97, G + 2, 13) + tuft(106, G + 2, 9), C.leaf2, 1.8),
  pebbles: ({ rng }) => fill(PEBBLES.map(([x, y, rx, ry]) => ell(x, y, rx, ry)).join(''), '#b9b0a0') +
    stroke(dots(Array.from({ length: 12 }, () => [80 + rng() * 140, G + 8 + rng() * 22])), '#d8cdb8', 1.4),
  leaves2: () => stroke(`M150 ${G - 34}V${G - 46}`, C.stem, 2.4) + fill(leafD(150, G - 42, 19, -42) + leafD(150, G - 42, 19, 42), C.leaf) +
    fill(circ(159, G - 33, 1.5) + circ(141, G - 30, 1.3), '#e9fbff'),
  clover: () => fill([[186, 242], [194, 246], [202, 241], [208, 247], [190, 250]].map(([x, y]) => circ(x - 2.2, y, 2.4) + circ(x + 2.2, y, 2.4) + circ(x, y - 2.6, 2.4)).join(''), '#5fb054'),
  leafy: () => `<g class="sway">${stroke(`M150 ${G - 46}V${G - 58}`, C.stem, 2.6)}` +
    fill([-80, -55, -30, 30, 55, 80, -10, 12].map((a, i) => leafD(150, G - 56 + (i % 3) * 2, 24 - (i % 3) * 3, a)).join(''), C.leaf) +
    fill([-65, -20, 20, 65].map((a) => leafD(150, G - 55, 17, a)).join(''), C.leaf2) + '</g>',
  ladybug: () => fill(`M118 ${G + 2}a4 3.4 0 0 1 8 0z`, '#d8453a') + stroke(`M122 ${G - 1.4}v3.4M120 ${G}h0M124 ${G}h0`, '#222', 1.1),

  // Days 8-13
  'tufts-right': () => stroke(tuft(194, G + 2, 11) + tuft(203, G + 2, 14) + tuft(212, G + 2, 9), C.leaf2, 1.8),
  wildflowers: () => stroke(`M112 ${G + 4}V${G - 10}M190 ${G + 6}V${G - 8}`, C.stem, 1.4) +
    fill(bloomD(112, G - 12, 3.2) + bloomD(190, G - 10, 3.2), '#fff') + stroke(dots([[112, G - 12], [190, G - 10]]), C.sun, 3),
  snail: () => fill(`M210 ${G + 5}q-14 0 -17 -2q9 -3.5 17 0z`, '#d9c3a0') + `<circle cx="207" cy="${G}" r="4.4" fill="#9a6b43"/>`,
  butterfly: () => butterfly(176, 182, '#fff', 0),
  'shrub-left': () => fill(circ(100, G - 4, 12) + circ(90, G + 2, 9) + circ(112, G + 2, 9), '#3d8a45') + stroke(dots([[96, G - 8], [104, G - 3], [90, G], [110, G + 1]]), '#69b765', 3.4),
  'stepping-stones': () => fill([[128, 252, 9, 3.2], [158, 256, 10, 3.4], [186, 262, 10, 3.6], [118, 266, 11, 3.8]].map(([x, y, rx, ry]) => ell(x, y, rx, ry)).join(''), '#a8a090'),

  // Days 14-20
  buds: () => fill(CROWN.map(([x, y]) => ell(x, y, 2.6, 3.8)).join(''), '#f0a6c0') + fill(CROWN.map(([x, y]) => `M${n(x - 3)} ${n(y + 2)}q3 4 6 0z`).join(''), C.leaf),
  meadow: () => fill(`M-600 ${G}V${G - 7}Q0 ${G - 13} 80 ${G - 8}T200 ${G - 9}T300 ${G - 11}H900V${G}z`, '#7fb85a') + stroke(tuft(110, G, 6) + tuft(124, G, 8) + tuft(176, G, 7) + tuft(190, G, 6), '#5fa04c', 1.4),
  'clover-flowers': () => stroke(dots([[185, 241], [196, 245], [203, 240], [207, 246]]), '#f7c6d9', 3),
  ladybug2: () => fill(`M170 ${G + 6}a4 3.4 0 0 1 8 0z`, '#d8453a') + stroke(`M174 ${G + 2.6}v3.4M172 ${G + 4}h0M176 ${G + 4}h0`, '#222', 1.1),
  ferns: () => fill([-70, -48, -26, -4].map((a) => leafD(98, G + 14, 17, a)).join('') + [4, 26, 48, 70].map((a) => leafD(202, G + 16, 17, a)).join(''), '#3c8a45') +
    fill([-58, -16].map((a) => leafD(98, G + 14, 11, a)).join('') + [16, 58].map((a) => leafD(202, G + 16, 11, a)).join(''), '#5fb05a'),
  dandelion: ({ uid }) => stroke(`M120 ${G + 6}V${G - 12}`, C.stem, 1.4) + `<circle cx="120" cy="${G - 15}" r="5" fill="#fbf9ef" opacity=".92"/>` +
    `<g class="drift">${stroke(dots([[126, G - 22], [132, G - 30], [112, G - 28]]), '#fff', 1.8)}</g>`,
  'bird-branch': () => stroke('M222 150Q206 158 188 148', '#6b4a2c', 2.4) + fill('M196 147c0-6 8-6 9 0l5-2-3 6h-10z', '#5a6d93'),

  // Days 21-30
  hills: () => fill(`M-600 ${G}V206Q-300 184 -100 204Q60 189 150 208T400 194Q650 184 900 206V${G}z`, '#b3d4a8') +
    fill(`M-600 ${G}V218Q-200 204 40 216Q150 206 260 218T900 214V${G}z`, '#9ac58f'),
  butterfly2: () => butterfly(112, 190, '#ffb347', 1.3),
  'petals-ground': ({ rng }) => stroke(dots(Array.from({ length: 10 }, () => [84 + rng() * 136, G + 6 + rng() * 14])), '#f7b6cf', 2.2),
  'berry-bush': () => fill(circ(204, G - 6, 11) + circ(194, G, 8), '#2f7a3a') + stroke(dots([[200, G - 8], [208, G - 4], [196, G], [205, G - 11]]), '#d8323a', 2.4),
  cloud: () => `<g class="drift">${fill(ell(112, 66, 18, 6) + ell(126, 61, 12, 6) + ell(98, 63, 10, 4.5), '#fff', ' opacity=".85"')}</g>`,
  'sun-rays': () => `<circle cx="196" cy="38" r="13" fill="#fff3b0"/>` + `<path d="M196 38L96 ${G}L136 ${G}zM196 38L150 ${G}L184 ${G}z" fill="#fff" opacity=".09"/>`,
  bee: () => `<g class="bee">${fill(ell(130, 200, 3.2, 2.2), '#ffcf3a')}${fill(ell(129, 197, 2.4, 1.6), '#fff', ' opacity=".75"')}</g>`,
  'flower-colors': () => stroke(`M98 ${G + 6}V${G - 6}M130 ${G + 8}V${G - 4}M178 ${G + 8}V${G - 3}`, C.stem, 1.2) +
    fill(bloomD(98, G - 8, 2.8) + bloomD(178, G - 5, 2.8), '#ffd84a') + fill(bloomD(130, G - 6, 2.8), '#f48fb1') + stroke(dots([[130, G - 6]]), '#ffd84a', 2.4),
  fence: () => fill(`M204 ${G + 4}V${G - 26}h5V${G + 4}zM214 ${G + 4}V${G - 22}h5V${G + 4}z`, '#8a6a46') + fill(ell(194, G + 6, 6, 3), '#a8a090'),

  // Day 30
  bloom: () => `<g class="sway">${fill(CROWN.map(([x, y]) => bloomD(x, y, 4.6)).join(''), '#f6a5c0')}${stroke(dots(CROWN), C.sun, 4.6)}</g>`,
  'flower-field': ({ rng }) => ['#ffd84a', '#f48fb1', '#fff'].map((c) => stroke(dots(Array.from({ length: 9 }, () => [82 + rng() * 136, G + 3 + rng() * 14])), c, 3.2)).join(''),
  bees: () => `<g class="bee" style="animation-delay:.6s">${fill(ell(160, 204, 3.2, 2.2) + ell(100, 214, 3.2, 2.2), '#ffcf3a')}</g>`,

  // Days 31-49
  'berry-bush2': () => fill(circ(92, G - 4, 10) + circ(102, G + 1, 8), '#2f7a3a') + stroke(dots([[90, G - 6], [98, G - 2], [94, G + 2]]), '#8a3fd0', 2.4),
  'stone-path': () => fill([[178, 250, 7, 2.6], [190, 256, 7, 2.8], [200, 263, 8, 3], [186, 270, 8, 3.2]].map(([x, y, rx, ry]) => ell(x, y, rx, ry)).join(''), '#c9c0ae'),
  'firefly-seeds': () => stroke(dots([[98, 172], [204, 160], [180, 126]]), '#fff6a0', 2.6, ' class="firefly"'),
  'tall-grass': () => stroke(tuft(86, G + 2, 20) + tuft(94, G + 2, 24) + tuft(204, G + 2, 22) + tuft(211, G + 2, 26), '#5fae55', 1.6),
  butterfly3: () => butterfly(206, 150, '#cfe3ff', 2.1),
  'stream-pebbles': () => fill(`M80 258Q110 250 150 262T220 262V270Q190 276 150 270T80 266z`, '#7fc3e0', ' opacity=".85"') + fill(ell(102, 258, 3, 1.8) + ell(172, 266, 3.4, 2), '#d5d0c4'),
  'hill-birds': () => stroke('M118 122q4 -4 8 0q4 -4 8 0M158 108q3 -3 6 0q3 -3 6 0M186 130q3 -3 6 0q3 -3 6 0', '#4a5568', 1.1),
  'flowers-blue-pink': ({ rng }) => stroke(dots(Array.from({ length: 6 }, () => [82 + rng() * 136, G + 4 + rng() * 10])), '#6f9bf0', 3) +
    stroke(dots(Array.from({ length: 6 }, () => [82 + rng() * 136, G + 4 + rng() * 10])), '#f7a6d0', 3),
  moss: () => fill(PEBBLES.map(([x, y, rx, ry]) => ell(x, y - ry * 0.4, rx * 0.8, ry * 0.7)).join(''), '#5a8a4a', ' opacity=".85"'),
  mushrooms: () => fill('M112 ' + (G + 12) + 'a6 5 0 0 1 12 0zM124 ' + (G + 14) + 'a4 3.4 0 0 1 8 0z', '#d8453a') + fill(`M116.5 ${G + 12}h3v5h-3zM127 ${G + 14}h2v4h-2z`, '#f1e6d0'),
  stump: () => fill(`M80 ${G + 8}q2 -16 4 -18h14q2 2 4 18z`, '#7a5636') + fill(ell(91, G - 10, 7, 2.4), '#c9a678'),
  mist: () => fill(ell(110, G - 6, 50, 6) + ell(196, G - 2, 44, 5), '#fff', ' class="drift" opacity=".35"'),
  wind: () => stroke('M84 150q10 -6 20 0t20 0M168 120q10 -6 20 0t20 0', '#fff', 1.2, ' class="drift" opacity=".5"'),
  'petals-air': ({ rng }) => stroke(dots(Array.from({ length: 6 }, () => [90 + rng() * 120, 120 + rng() * 80])), '#f9c9dc', 2.4, ' class="drift"'),

  // Day 50
  season: () => tintRect(0),
  pond: () => fill(ell(112, 254, 34, 9), '#6fb4d6') + fill(ell(108, 252, 24, 5), '#9ad0e6', ' opacity=".7"'),
  'fruit-tree': () => fill(`M193 ${G + 4}Q195 ${G - 24} 196 ${G - 34}h6Q202 ${G - 24} 204 ${G + 4}z`, '#6b4a2c') +
    fill(circ(198, 182, 24) + circ(182, 192, 14) + circ(210, 192, 12), '#3f8f3f') + stroke(dots(FRUIT), '#a9c24a', 3.2),
  'leaves-fall': () => `<g class="fall">${fill(leafD(120, 90, 6, 40) + leafD(176, 70, 6, -30), '#e8832a')}</g>`,
  'leaves-fall2': () => `<g class="fall" style="animation-delay:-3s">${fill(leafD(140, 80, 6, 60) + leafD(198, 100, 6, -50), '#cf5a2a')}</g>`,
  lilies: () => fill(circ(104, 254, 4) + circ(120, 256, 3.6) + circ(112, 250, 3), '#4f9a4a') + stroke(dots([[104, 253], [120, 255]]), '#fff', 2.4),
  frog: () => fill(ell(136, 256, 4.4, 3), '#5fae55') + stroke(dots([[134.5, 253.4], [137.5, 253.4]]), '#fff', 1.6),
  reflections: () => stroke('M94 252h20M102 256h16', '#fff', 1.2, ' opacity=".5"'),

  // Days 62-74
  'fruit-ripe': () => stroke(dots(FRUIT), '#e8832a', 3.4),
  ripples: () => stroke('M120 254a9 3 0 1 0 .1 0', '#fff', 1, ' class="ripple" opacity=".6"'),
  wheelbarrow: () => fill('M168 252l22 0l-4 9h-14z', '#b0553a') + fill(circ(194, 263, 3.4), '#3b3b3b'),
  dusk: () => tintRect(1),
  'long-shadows': () => fill(`M154 ${G + 6}L222 ${G + 12}L154 ${G + 14}zM190 ${G + 6}L222 ${G + 13}L190 ${G + 12}z`, '#000', ' opacity=".14"'),
  'low-light': () => tintRect(2),

  // Day 75-99
  'golden-hour': () => tintRect(3) +
    `<path d="M84 ${G}L116 -20L150 -20L110 ${G}zM110 ${G}L180 -20L210 -20L160 ${G}z" fill="#ffe1a0" opacity=".07"/>`,
  fireflies: () => stroke(dots([[92, 130], [208, 120], [120, 84], [186, 150], [100, 190], [214, 190]]), '#fff2a0', 2.8, ' class="firefly"'),
  ripening: () => stroke(dots(FRUIT), '#e0541f', 3.6),
  fireflies2: () => `<g class="firefly" style="animation-delay:-1.4s">${stroke(dots([[130, 150], [170, 100], [84, 160], [220, 170], [150, 70]]), '#ffe27a', 2.8)}</g>`,
  lantern: () => fill(`M126 ${G + 4}V${G - 22}h2V${G + 4}z`, '#4a3626') + fill(`M122 ${G - 32}h10v9h-10z`, '#ffd27a') + `<g class="breathe"><circle cx="127" cy="${G - 28}" r="14" fill="#ffd27a" opacity=".3"/></g>`,
  moths: () => `<g class="flutter" style="animation-delay:-2s">${fill(wings(126, G - 40, 2.2) + wings(176, 150, 2.2), '#eadfc4')}</g>`,
  'light-breath': ({ uid }) => `<g class="breathe"><circle cx="150" cy="${G - 30}" r="110" fill="url(#glow-${uid})" opacity=".28"/></g>`,
  sapling: () => stroke(`M176 ${G + 2}V${G - 26}`, '#5a3f26', 2.2) + fill(leafD(176, G - 20, 13, -50) + leafD(176, G - 26, 14, 50) + leafD(176, G - 30, 12, -10), C.leaf2),
  'canopy-shadow': () => fill(ell(150, G + 8, 58, 8), '#000', ' opacity=".13"'),
  'dusk-stars': () => stroke(dots([[96, 24], [118, 14], [140, 30], [166, 12], [190, 26], [208, 14], [104, 50], [200, 52]]), '#fff', 1.4, ' class="star"'),

  reeds: () => stroke(tuft(84, 254, 14) + tuft(142, 256, 12), '#5fa04c', 1.6),
  'glow-flowers': () => stroke(dots([[112, G - 12], [190, G - 10], [130, G - 6]]), '#fff2a0', 3.4, ' opacity=".7"'),
  owl: () => fill(ell(207, 144, 3, 4), '#4a3b2e'),
  'sapling-leaves': () => fill(leafD(176, G - 8, 12, -70) + leafD(176, G - 14, 12, 70), C.leaf2),

  // Day 100
  tree: () => `<g class="sway">${fill(`M138 ${G + 4}Q144 ${G - 40} 142 ${G - 82}h16Q156 ${G - 40} 162 ${G + 4}z`, '#6b4a2c')}` +
    fill(circ(150, 128, 50) + circ(112, 150, 30) + circ(188, 150, 30), '#3f8f3f') +
    fill(circ(140, 118, 28) + circ(172, 130, 24), '#5fae55') + stroke(dots([[130, 104], [160, 98], [176, 124], [120, 134], [150, 142], [186, 150]]), '#f9c9dc', 4) + '</g>',
  'light-shafts': () => `<g class="breathe"><path d="M100 -40L130 -40L160 ${G}L90 ${G}zM168 -40L190 -40L220 ${G}L180 ${G}z" fill="#fff6c8" opacity=".06"/></g>`,
  birds: () => stroke('M120 70q4 -4 8 0q4 -4 8 0M172 56q3 -3 6 0q3 -3 6 0', '#3b3b4a', 1.3),
  'petals-drift': ({ rng }) => stroke(dots(Array.from({ length: 8 }, () => [96 + rng() * 108, 90 + rng() * 120])), '#f9c9dc', 2.6, ' class="drift"'),
};
