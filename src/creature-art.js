// Creature drawings: one function per element in the progression table (scene.js).
// A small round fox-owl in a cozy nook. Coordinates are in the 300x300 viewBox, the floor line is y 214.
// Key elements sit in x 80-220 (the band tall phones show); only the wall and floor bleed past it.
// The creature grows by adding parts, never by redrawing: fur discs and wings sit behind the body (z in scene.js),
// ears and tails are laid over the older, smaller ones. Compact compound paths, no random, no clock.

import { r1 } from './scene.js';

// Full-screen tints: [day, color, opacity]. The renderer blends them to find the wall-top color.
export const WALL_TOP = '#34253a';
export const TINTS = [[50, '#d9822f', 0.16], [71, '#150c24', 0.2]];
const tintRect = (i) => `<rect x="-600" y="-600" width="1500" height="900" fill="${TINTS[i][1]}" opacity="${TINTS[i][2]}"/>`;

const C = {
  amber: '#e8963c', fluff: '#f2ad52', cream: '#fbe8c4', dark: '#26161e', blush: '#f08a8a', foot: '#c9702a',
  ear: '#b8542f', wood: '#7a5230', straw: '#e3bf6f', gold: '#ffe9a8',
};

const n = r1;
const ell = (x, y, rx, ry) => `M${n(x - rx)} ${n(y)}a${n(rx)} ${n(ry)} 0 1 0 ${n(2 * rx)} 0a${n(rx)} ${n(ry)} 0 1 0 ${n(-2 * rx)} 0z`;
const circ = (x, y, r) => ell(x, y, r, r);
const dots = (pts) => pts.map(([x, y]) => `M${n(x)} ${n(y)}h0`).join('');
const rr = (x, y, w, h, r = 0) => `M${n(x + r)} ${n(y)}h${n(w - 2 * r)}a${r} ${r} 0 0 1 ${r} ${r}v${n(h - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${r}h${n(-(w - 2 * r))}a${r} ${r} 0 0 1 ${-r} ${-r}v${n(-(h - 2 * r))}a${r} ${r} 0 0 1 ${r} ${-r}z`;
const stroke = (d, color, w, extra = '') => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${extra}/>`;
const fill = (d, color, extra = '') => `<path d="${d}" fill="${color}"${extra}/>`;
const blur = (uid) => ` filter="url(#blur-${uid})"`;
// A round fur outline: k soft bumps around a circle.
const fluffy = (cx, cy, r, k, amp) => {
  const p = (a, rad) => `${n(cx + Math.cos(a) * rad)} ${n(cy + Math.sin(a) * rad)}`;
  let d = '';
  for (let i = 0; i < k; i++) {
    const a0 = (i / k) * 2 * Math.PI;
    const a1 = ((i + 1) / k) * 2 * Math.PI;
    d += `${i ? '' : `M${p(a0, r)}`}Q${p((a0 + a1) / 2, r * (1 + amp))} ${p(a1, r)}`;
  }
  return `${d}z`;
};
const leaf = (x, y, len, ang) => {
  const a = (ang * Math.PI) / 180;
  const tx = x + Math.sin(a) * len;
  const ty = y - Math.cos(a) * len;
  const px = Math.cos(a) * len * 0.3;
  const py = Math.sin(a) * len * 0.3;
  return `M${n(x)} ${n(y)}Q${n((x + tx) / 2 + px)} ${n((y + ty) / 2 + py)} ${n(tx)} ${n(ty)}Q${n((x + tx) / 2 - px)} ${n((y + ty) / 2 - py)} ${n(x)} ${n(y)}z`;
};
const quad = (p0, c, p1, t) => [0, 1].map((i) => n((1 - t) * (1 - t) * p0[i] + 2 * (1 - t) * t * c[i] + t * t * p1[i]));

// Places shared by several elements, so later parts land on earlier ones.
const EYES = [[143.5, 191], [156.5, 191]];
const SILL_Y = 108;
const CANOPY = [193, 78, 9];
const GLASS = 'M174 54h36v52h-36z';
const WING_L = 'M126 186C108 186 92 174 84 150C98 156 108 158 122 166z';
const WING_R = 'M174 186C192 186 208 174 216 150C202 156 192 158 178 166z';
const SCARVES = ['#4f9ac9', '#8a6fc9', '#4fb59a', '#d9628a'];
const GIFTS = ['#d9628a', '#4f9ac9', '#8a6fc9', '#e0a458', '#4fb59a'];

export const DRAW = {
  // Day 0: a dim, candle-lit nook and a speckled egg in a straw nest
  nook: ({ rng }) => fill('M-600 150H900V214H-600z', '#3b2a42') + stroke('M-600 150H900', '#5a4160', 2) +
    stroke(dots(Array.from({ length: 16 }, () => [72 + rng() * 156, 8 + rng() * 134])), '#4d3856', 2.4, ' opacity=".5"') +
    stroke('M60 214L20 300M110 214L90 300M190 214L210 300M240 214L280 300', '#241620', 1, ' opacity=".5"'),
  candle: () => fill('M101 198h14v3h-14zM103 201h2.6v13H103zM111.4 201H114v13h-2.6z', C.wood) + fill(rr(105.5, 187, 6, 11, 1.2), C.cream) +
    '<path class="flame" d="M108.5 177q3.4 4.6 0 9.2q-3.4 -4.6 0 -9.2z" fill="#ffcf5a"/>',
  glow: ({ uid }) => `<circle class="cglow" cx="110" cy="186" r="74" fill="url(#cg-${uid})"/>`,
  nest: () => fill(ell(150, 208, 23, 6.5), '#a9772f') +
    stroke('M129 206q6 -4 12 -1M141 211q8 2 16 0M159 205q6 -3 13 1M134 210q4 3 9 3M163 211q5 -1 9 -4M148 203q5 -2 9 0', C.straw, 1.4),
  egg: ({ rng }) => `<path class="wob" d="${ell(150, 196, 11.5, 14.5)}" fill="#f6ead2"/>` +
    stroke(dots([[-6, -8], [3, -10], [7, -2], [-8, 2], [0, 1], [5, 8], [-3, 9]].map(([x, y]) => [150 + x + (rng() - 0.5) * 2, 196 + y + (rng() - 0.5) * 2])), '#b98a5a', 1.5, ' class="wob"') +
    stroke('M132 208q9 5 18 3q9 2 18 -3M138 211q6 2 12 1q7 1 12 -1', '#d8b25e', 1.8),

  // Days 1-6: the egg warms, cracks and begins to glow
  blanket: ({ uid }) => `<circle class="cglow2 egg-only" cx="150" cy="196" r="32" fill="url(#cg-${uid})"/>` +
    fill('M121 204q-5 6 1 10q5 -1 8 -6zM179 204q5 6 -1 10q-5 -1 -8 -6z', '#8a5fa8') + stroke('M122 213.5q28 12 56 0', '#b996d3', 3),
  crack1: () => stroke('M146 184.5l3.2 3.8l-3 3l3.4 4', '#7a5a3a', 1.1, ' class="wob"'),
  crack2: () => stroke('M156 190l-3.4 3l3 3l-3 4', '#7a5a3a', 1.1, ' class="wob"') +
    '<path class="ctw egg-only" d="M166 176l1.1 2.9l2.9 1.1l-2.9 1.1l-1.1 2.9l-1.1 -2.9l-2.9 -1.1l2.9 -1.1z" fill="#fff6c8"/>',
  feathers: () => fill(leaf(131, 205, 9, -62) + leaf(169, 205, 9, 62) + leaf(140, 209, 8, -100), '#f7e7ee'),
  'shadow-eyes': () => `<g class="peer egg-only">${fill(ell(150, 197, 6.5, 9), '#6b4a3a', ' opacity=".4"')}${stroke(dots([[147.5, 193], [152.5, 193]]), '#ffe27a', 2.4)}</g>`,
  'crack-wide': () => stroke('M146 184l4 5l-4 4l5 5M156 189l-4 3l3 4l-4 5', C.gold, 3.4, ' opacity=".8" class="wob"') +
    stroke('M146 184l4 5l-4 4l5 5M156 189l-4 3l3 4l-4 5', '#6b4a2a', 1.3, ' class="wob"'),

  // Day 7: it hatches
  hatchling: () => fill(circ(150, 194, 16), C.amber) + `<path class="cbreath" d="${ell(150, 203, 9, 6.5)}" fill="${C.cream}"/>` +
    fill(circ(...EYES[0], 4) + circ(...EYES[1], 4), C.dark) + stroke(dots([[145, 189.3], [158, 189.3]]), '#fff', 2.2),
  shell: () => fill('M124 208q0 -7 8 -8l4 5q-1 5 -6 5zM164 207l5 -4q8 1 8 8l-7 1q-4 0 -6 -5z', '#f6ead2') +
    stroke('M132 200l2 3l2 -2l2 3M165 203l2 -2l2 3l2 -2', '#d9c49a', 1),

  // Days 8-13
  smile: () => stroke('M146.5 197q3.5 3 7 0', C.dark, 1.3) + stroke(dots([[138, 197], [162, 197]]), C.blush, 5.5, ' opacity=".55"') +
    fill('M148.6 193.6h2.8l-1.4 2z', '#c9573c') + `<path class="lids blink" d="${circ(...EYES[0], 4.3)}${circ(...EYES[1], 4.3)}" fill="${C.amber}"/>`,
  'feet-tail': () => fill(ell(143.5, 211, 5, 2.8) + ell(156.5, 211, 5, 2.8), C.foot) +
    `<path class="wag" d="M164 202q14 2 17 -10q2 -8 -4 -11" fill="none" stroke="${C.amber}" stroke-width="5.5" stroke-linecap="round"/>`,
  block: () => fill(rr(117, 204, 10, 10, 1), '#d9a45b', ' stroke="#8a5a2b" stroke-width=".8"'),
  'ear-tufts': () => fill('M139 182l-4 -12l11 9zM161 182l4 -12l-11 9z', C.amber) + fill('M139 179l-2 -6l5 4zM161 179l2 -6l-5 4z', C.ear),
  cushion: () => fill(rr(186, 205, 32, 9, 4.5), '#6c8fb4') + stroke(dots([[196, 209.5], [202, 209.5], [208, 209.5]]), '#a9c4e0', 1.2),
  tilt: () => stroke('M139.5 184.5q4 -3 8 -1M152.5 183.5q4 -2 8 1', C.dark, 1.1),

  // Day 14: juvenile, a bigger and fluffier body with longer ears and tail
  juvenile: () => fill(fluffy(150, 190, 21, 12, 0.09), C.fluff),
  growth: () => fill('M136 183l-9 -26l22 20zM164 183l9 -26l-22 20z', C.amber) + fill('M136 177l-5 -15l11 11zM164 177l5 -15l-11 11z', C.ear) +
    `<path class="wag" d="M177 181q-5 -6 -1 -13" fill="none" stroke="${C.amber}" stroke-width="5" stroke-linecap="round"/>`,

  // Days 15-29: the room fills up
  window: () => fill(`M170 50h44v58h-44z${GLASS}M191 54h2v52h-2zM174 79h17v2h-17zM193 79h17v2h-17zM166 ${SILL_Y}h52v4h-52z`, '#6b4a2e', ' fill-rule="evenodd"') +
    fill(GLASS, '#9fd0ee') + fill(`M174 ${SILL_Y}L124 214H186L210 ${SILL_Y}z`, '#ffe9b0', ' opacity=".07"'),
  'sprout-pot': () => fill(`M172 ${SILL_Y}l1.5 -7h9l1.5 7z`, '#c8693f') + stroke(`M178 ${SILL_Y - 7}v-5q-5 -1 -6 -5M178 ${SILL_Y - 11}q4 -1 6 -5`, '#6fbf5a', 1.6),
  stripes: () => stroke('M143 171l1.8 7M150 169.5v8M157 171l-1.8 7', C.foot, 1.6),
  ball: () => '<circle class="bounce" cx="180" cy="209.5" r="4.5" fill="#e0584f" stroke="#ffd0c8" stroke-width=".8"/>',
  whiskers: () => stroke('M137 195l-8 -1.5M137.5 197.5l-8 1.5M163 195l8 -1.5M162.5 197.5l8 1.5', C.cream, 0.9),
  bookshelf: () => fill('M80 152h20v62h-20z', '#6b4a2e') + fill('M82 154h16v18h-16zM82 175h16v18h-16zM82 196h16v18h-16z', '#2a1a22'),
  rug: () => fill(ell(150, 222, 64, 6.5), '#9b4f55') + stroke(ell(150, 222, 54, 4.6), '#d98a7a', 1),
  butterfly: () => `<path class="flutter" d="${ell(187, 83, 3.6, 2.6)}${ell(193, 83, 3.6, 2.6)}" fill="#f5a8c8"/>`,
  'fur-tufts': () => fill('M129 195l-6 3l6 2zM129 200l-6 4l7 0zM171 195l6 3l-6 2zM171 200l6 4l-7 0z', '#ffd9a0'),
  squint: () => `<g class="squint"><path d="${circ(...EYES[0], 4.3)}${circ(...EYES[1], 4.3)}" fill="${C.amber}"/>${stroke('M139.5 192q4 -4 8 0M152.5 192q4 -4 8 0', C.dark, 1.5)}</g>`,
  lantern: () => stroke('M132 -10V40', '#3a2a35', 0.8) + fill(rr(127, 40, 10, 14, 3), '#e0953a') + fill(circ(132, 47, 3), C.gold),
  berries: () => fill('M196 108q7 -9 14 0z', '#8a5a3a') + stroke(dots([[199, 104], [203, 102.5], [207, 104], [203, 105.6]]), '#c0394f', 3.4),
  snail: () => `<g class="crawl">${stroke('M104 223q6 1 14 0', '#cdb78f', 2.6)}${fill(circ(112, 220, 3.4), '#d9a45b')}</g>`,
  scarf: ({ rng }) => fill('M138 201q12 6 24 0l-1 4q-11 6 -22 0zM158 203l3 10l-4 1l-1 -9z', SCARVES[Math.floor(rng() * SCARVES.length)]),
  curtains: () => {
    const p0 = [80, 30];
    const c = [115, 44];
    const p1 = [150, 34];
    const bulbs = [0.3, 0.65].map((t) => quad(p0, c, p1, t)).concat([0.35, 0.7].map((t) => quad(p1, [185, 24], [220, 28], t)));
    return fill('M166 48q4 30 0 62h8q-3 -32 1 -62zM218 48q-4 30 0 62h-8q3 -32 -1 -62z', '#b35a6a') +
      stroke('M80 30Q115 44 150 34T220 28', '#3a2a35', 0.8) + stroke(dots(bulbs), C.gold, 3, ' class="twinkle"');
  },

  // Day 30: adult
  adult: () => fill(fluffy(150, 186, 26, 14, 0.08), C.fluff) + fill('M146 162l-2 -12l6 8l2 -14l3 14l6 -7l-2 12z', '#d97d2b'),
  poise: () => `<path class="cbreath" d="${ell(150, 205, 10, 5)}" fill="${C.cream}"/>` +
    fill('M134 182l-12 -32l25 24zM166 182l12 -32l-25 24z', C.amber) + fill('M134 176l-7 -19l14 14zM166 176l7 -19l-14 14z', C.ear),

  // Days 31-49
  frames: () => fill(rr(84, 56, 14, 18, 1) + rr(103, 66, 12, 14, 1), '#5a3d28') + fill(rr(86, 58, 10, 14, 0.5) + rr(105, 68, 8, 10, 0.5), '#d9b98a'),
  books: () => fill('M83 193v-12h3v12zM87 193v-9h3v9zM91 193v-11h3v11zM84 214v-8h4v8z', '#c0504d') + fill('M94 193v-8h3v8zM90 214v-10h3v10zM94 214v-7h3v7z', '#4f7fb5'),
  'light-string': () => stroke('M100 40q30 18 66 2', '#3a2a35', 0.8) + stroke(dots([quad([100, 40], [130, 58], [166, 42], 0.25), quad([100, 40], [130, 58], [166, 42], 0.55), quad([100, 40], [130, 58], [166, 42], 0.85)]), '#7fd0c0', 3, ' class="twinkle" style="animation-delay:-1.4s"'),
  hammock: () => `<g class="sway2">${fill('M176 122q19 28 38 0z', '#b98a5a', ' opacity=".55"')}${stroke('M176 122q19 28 38 0', '#d9b98a', 2.2)}</g>`,
  'fruit-basket': () => fill('M83 152h14l-2 -6h-10z', '#b98a5a') + stroke(dots([[86, 144.5], [90, 143], [94, 144.5]]), '#f08a3c', 4),
  'tiny-hat': () => fill('M153 165q4 -10 14 -4l-1 4zM159.4 158.5h1.4v-3h-1.4z', C.wood),
  flute: () => stroke('M98 222L121 218', '#d9a45b', 2.6) + stroke(dots([[106, 220.6], [111, 219.8], [116, 219]]), C.dark, 1),
  wink: () => `<g class="wink"><path d="${circ(...EYES[1], 4.3)}" fill="${C.amber}"/>${stroke('M153 191q3.5 -3 7 0', C.dark, 1.5)}</g>`,
  chimes: () => '<path class="chime" d="M160 34v8M156 42v10M160 42v14M164 42v8" stroke="#cfd8e8" stroke-width="1.6" stroke-linecap="round" fill="none"/>',
  curios: () => fill('M80 100h32v2.5h-32z', C.wood) + fill('M84 100v-6q3 -3 6 0v6z', '#4fb59a') + fill(circ(100, 97, 3.2), '#e0a458'),
  'season-window': () => stroke(`M${CANOPY[0]} 104V${CANOPY[1] + 8}`, '#5a3d28', 2) + fill(circ(...CANOPY), '#5fa05a') +
    stroke(dots([[188, 74], [197, 76], [193, 70]]), '#f6a5c0', 2.2),
  'rug-pattern': () => stroke(ell(150, 222, 44, 3.6) + ell(150, 222, 34, 2.6), '#e8c37a', 1) + stroke(dots([[112, 222], [126, 222], [138, 222], [162, 222], [174, 222], [188, 222]]), '#e8c37a', 2.2),
  'wing-buds': () => fill(ell(127, 181, 5, 6) + ell(173, 181, 5, 6), '#ffd9a0'),
  aura: ({ uid }) => `<circle class="cglow2" cx="150" cy="190" r="46" fill="url(#cg-${uid})"/>`,

  // Day 50: winged
  winged: () => fill(WING_L + WING_R, '#e0a24a'),
  shimmer: () => fill(circ(150, 190, 22), '#7fe0d0', ' opacity=".14"') +
    stroke('M134 168q6 -4 12 -3M154 165q6 -1 12 3M127 180q-3 6 -1 12M173 180q3 6 1 12', '#9fe8d8', 1.6, ' opacity=".8"'),
  firefly: () => `<path class="flutter" style="animation-duration:5s" d="${circ(188, 160, 2)}" fill="#fff6c8" stroke="${C.gold}" stroke-opacity=".4" stroke-width="4"/>`,
  'warm-room': () => tintRect(0),

  // Days 51-74
  'wing-feathers': () => stroke('M118 170q-14 -2 -22 -14M114 176q-14 2 -26 -4M120 180q-16 6 -26 4M182 170q14 -2 22 -14M186 176q14 2 26 -4M180 180q16 6 26 4', '#f4d08a', 1.2),
  'firefly-play': () => `<path class="cloop" d="${circ(188, 175, 1.5)}" fill="#e8fff8" stroke="#9fe8d8" stroke-opacity=".35" stroke-width="4"/>`,
  autumn: () => fill(GLASS, '#e8832a', ' opacity=".16"') + fill(circ(...CANOPY), '#e8832a', ' opacity=".9"') +
    `<path class="cfall" d="${leaf(188, 90, 5, 40)}" fill="#c0392b"/>`,
  hover: () => `<path class="hshadow" d="${ell(150, 215, 15, 2.4)}" fill="#000" opacity=".25"/>` + stroke(dots([[140, 216], [160, 216], [150, 219]]), C.gold, 1.2),
  'gift-shelf': () => fill('M80 126h32v2.5h-32z', C.wood) + fill(rr(84, 117, 9, 9, 1) + rr(105, 119, 7, 7, 1), '#b35a6a') + fill(rr(95, 120, 8, 6, 1), '#4f7fb5'),
  'wing-glow': ({ uid }) => `<path class="cglow2" d="${WING_L}${WING_R}" fill="none" stroke="#bff5e8" stroke-width="4" stroke-opacity=".6"${blur(uid)}/>`,
  behaviors: () => stroke('M118 205q-6 -2 -10 0M182 205q6 -2 10 0M112 209q-5 -1 -8 1', C.cream, 1.2, ' opacity=".5"'),
  'calm-light': () => tintRect(1),
  'faint-marks': () => fill('M150 178l2 3l-2 3l-2 -3z', '#fff0c8', ' opacity=".35"'),

  // Days 75-99: elder marks, gifts and accessories
  'elder-marks': () => fill('M150 177l3 4.5l-3 4.5l-3 -4.5z', '#fff0c8') + stroke('M145 181h-5M155 181h5', '#fff0c8', 1),
  'gift-door': () => fill(rr(193, 219, 22, 6, 2), C.wood) + fill(rr(200, 211, 10, 10, 1), '#d9628a') + stroke('M205 211v10M200 216h10', C.cream, 1),
  'more-marks': () => stroke(dots([[140, 180], [160, 180], [137, 184], [163, 184]]), '#fff0c8', 1.6),
  'lanterns-glow': ({ uid }) => `<circle class="cglow2" cx="132" cy="47" r="22" fill="url(#cg-${uid})"/>`,
  eyebrows: () => stroke('M138 183q5 -4 10 -1M152 182q5 -3 10 1', '#fff0d8', 2.2),
  sparkles: () => stroke(dots([[118, 150], [186, 140], [132, 126], [170, 120]]), C.gold, 2, ' class="cdrift"'),
  sparkles2: () => stroke(dots([[104, 170], [198, 168], [150, 112], [112, 196]]), '#fff6c8', 1.8, ' class="cdrift" style="animation-delay:-3s"'),
  'shell-cap': () => fill('M132 166q-1 -9 9 -8q6 3 3 9z', '#f2bfc8') + stroke('M137 159v6M140 160l-1 5M134 161l1 4', '#c98a96', 0.6),
  'crest-flower': () => stroke(dots([[150, 142.6], [153, 145], [152, 148], [148, 148], [147, 145]]), '#f9a8d4', 3.4) + stroke(dots([[150, 145.4]]), '#ffe27a', 2),
  charms: () => stroke('M139 203q11 7 22 0', C.gold, 0.8) + stroke(dots([[143, 206], [157, 206], [150, 208.6]]), '#f2bfc8', 3.2),

  // Day 100: elder
  elder: () => stroke('M137 195l-20 -4M137.5 198l-22 4M163 195l20 -4M162.5 198l22 4', C.cream, 1) + stroke(circ(150, 186, 31), C.gold, 0.8, ' opacity=".5"'),
  ceremony: ({ rng }) => stroke(dots(Array.from({ length: 14 }, () => [90 + rng() * 120, 30 + rng() * 150])), '#ffd27a', 2, ' opacity=".8"') +
    fill(rr(185, 215, 7, 7, 1), '#4fb59a') + stroke('M188.5 215v7M185 218.5h7', C.cream, 0.8),
};

// Past day 100 the room stays as it is and one small gift arrives each morning, so it changes with the day.
export const EXTRA = ({ rng }) => {
  const color = GIFTS[Math.floor(rng() * GIFTS.length)];
  const x = n(158 + rng() * 18);
  return fill(rr(x, 215, 7, 7, 1), color) + stroke(`M${n(x + 3.5)} 215v7M${x} 218.5h7`, C.cream, 0.8);
};
