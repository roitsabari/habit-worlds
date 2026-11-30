// Scene registry: the single source of truth for the day-by-day visual progression.
// A world is a pure function of the Streak. Day N shows every element with `at <= N` and nothing later.
// No clock, no Math.random: shape, position and tint come from a seed of world id + element day.

import { MILESTONES } from './rules.js';
import { AMBIENT, STILL, still, tierOf, ambientDecay } from './ambient.js';

export const MAX_DAY = 100;
export const MILESTONE_DAYS = MILESTONES;
// 'creature' sits between the midground and the foreground; only the Creature world uses it.
export const LAYERS = ['bg', 'mid', 'creature', 'fg', 'light'];

export function fnv(str, h = 2166136261) {
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry32(a) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const r1 = (n) => Math.round(n * 10) / 10;

/** Seeded generator for one element: world id + element day (+ id, so two elements of one day differ). */
export function rngFor(world, at, id = '') {
  return mulberry32(fnv(`${world}:${at}:${id}`));
}

/** Streak clamped to the days that have art. Streaks above 100 look like day 100. */
export const dayFor = (streak) => Math.min(MAX_DAY, Math.max(0, Math.floor(Number(streak) || 0)));

// kind drives the press animation of the element that was just earned:
//   grow = rises from its base, bloom = opens with an overshoot, light = flares on, fade = eases in.
// plant: droops slightly while the world is resting.
// z: draw order inside a layer before the day (default 0). The Creature uses it to put fur and wings behind the body.
const E = (id, at, layer, kind, plant = false, z = 0) => ({ id, at, layer, kind, plant, z });

export const TABLE = {
  garden: [
    E('soil', 0, 'fg', 'fade'), E('mound', 0, 'fg', 'grow'), E('dawn', 0, 'light', 'fade'),
    E('sprout', 1, 'mid', 'grow', true), E('dew', 1, 'fg', 'light'), E('beam', 1, 'light', 'fade'),
    E('stem2', 2, 'mid', 'grow', true),
    E('tufts-left', 3, 'fg', 'grow', true),
    E('pebbles', 4, 'fg', 'fade'),
    E('leaves2', 5, 'mid', 'grow', true),
    E('clover', 6, 'fg', 'grow', true),
    E('leafy', 7, 'mid', 'bloom', true), E('ladybug', 7, 'fg', 'light'),
    E('tufts-right', 8, 'fg', 'grow', true),
    E('wildflowers', 9, 'fg', 'bloom', true),
    E('snail', 10, 'fg', 'fade'),
    E('butterfly', 11, 'fg', 'light'),
    E('shrub-left', 12, 'mid', 'grow', true),
    E('stepping-stones', 13, 'fg', 'fade'),
    E('buds', 14, 'mid', 'bloom', true),
    E('meadow', 15, 'bg', 'fade'),
    E('clover-flowers', 16, 'fg', 'bloom', true),
    E('ladybug2', 17, 'fg', 'light'),
    E('ferns', 18, 'fg', 'grow', true),
    E('dandelion', 19, 'fg', 'bloom', true),
    E('bird-branch', 20, 'bg', 'fade'),
    E('hills', 21, 'bg', 'fade'),
    E('butterfly2', 22, 'fg', 'light'),
    E('petals-ground', 23, 'fg', 'fade'),
    E('berry-bush', 24, 'mid', 'grow', true),
    E('cloud', 25, 'bg', 'fade'),
    E('sun-rays', 26, 'light', 'fade'),
    E('bee', 27, 'fg', 'light'),
    E('flower-colors', 28, 'fg', 'bloom', true),
    E('fence', 29, 'mid', 'grow'),
    E('bloom', 30, 'mid', 'bloom', true), E('flower-field', 30, 'fg', 'bloom', true), E('bees', 30, 'fg', 'light'),
    E('berry-bush2', 31, 'mid', 'grow', true),
    E('stone-path', 32, 'fg', 'fade'),
    E('firefly-seeds', 34, 'light', 'light'),
    E('tall-grass', 35, 'fg', 'grow', true),
    E('butterfly3', 36, 'fg', 'light'),
    E('stream-pebbles', 38, 'fg', 'fade'),
    E('hill-birds', 39, 'bg', 'fade'),
    E('flowers-blue-pink', 40, 'fg', 'bloom', true),
    E('moss', 42, 'fg', 'fade'),
    E('mushrooms', 43, 'fg', 'grow'),
    E('stump', 44, 'mid', 'grow'),
    E('mist', 46, 'light', 'fade'),
    E('wind', 47, 'bg', 'fade'),
    E('petals-air', 49, 'light', 'light'),
    E('season', 50, 'light', 'fade'), E('pond', 50, 'mid', 'fade'), E('fruit-tree', 50, 'mid', 'grow', true), E('leaves-fall', 50, 'fg', 'light'),
    E('leaves-fall2', 52, 'fg', 'light'),
    E('lilies', 53, 'mid', 'bloom'),
    E('frog', 55, 'fg', 'light'),
    E('reflections', 58, 'mid', 'fade'),
    E('reeds', 60, 'fg', 'grow', true),
    E('fruit-ripe', 62, 'mid', 'light'),
    E('ripples', 65, 'mid', 'light'),
    E('wheelbarrow', 68, 'mid', 'grow'),
    E('dusk', 71, 'light', 'fade'),
    E('long-shadows', 72, 'fg', 'fade'),
    E('low-light', 74, 'light', 'fade'),
    E('golden-hour', 75, 'light', 'fade'), E('fireflies', 75, 'light', 'light'), E('ripening', 75, 'mid', 'light'),
    E('fireflies2', 78, 'light', 'light'),
    E('glow-flowers', 80, 'light', 'light'),
    E('lantern', 82, 'mid', 'light'),
    E('owl', 84, 'mid', 'light'),
    E('moths', 86, 'light', 'light'),
    E('light-breath', 89, 'light', 'fade'),
    E('sapling', 91, 'mid', 'grow', true),
    E('sapling-leaves', 93, 'mid', 'grow', true),
    E('canopy-shadow', 95, 'fg', 'fade'),
    E('dusk-stars', 97, 'bg', 'light'),
    E('tree', 100, 'mid', 'bloom', true), E('light-shafts', 100, 'light', 'fade'), E('birds', 100, 'mid', 'light'), E('petals-drift', 100, 'light', 'light'),
  ],
  sky: [
    E('haze', 0, 'bg', 'fade'), E('star0', 0, 'mid', 'light'),
    E('star1', 1, 'mid', 'light'),
    E('star2', 2, 'mid', 'light'), E('haze2', 2, 'bg', 'fade'),
    E('star3', 3, 'mid', 'light'), E('dust', 3, 'bg', 'fade'),
    E('cluster1', 4, 'mid', 'light'),
    E('nebula', 5, 'bg', 'fade'),
    E('shoot1', 6, 'fg', 'fade'),
    E('constellation', 7, 'mid', 'light'),
    E('moon', 8, 'mid', 'grow'),
    E('moon-climb', 9, 'mid', 'light'),
    E('star-colors', 10, 'mid', 'light'),
    E('cluster2', 11, 'mid', 'light'),
    E('planet', 12, 'mid', 'light'),
    E('planet-glow', 13, 'mid', 'light'),
    E('orbit', 14, 'mid', 'light'),
    E('moon-half', 15, 'mid', 'light'),
    E('nebula2', 16, 'bg', 'fade'),
    E('stars-more', 17, 'mid', 'light'),
    E('dust-band', 18, 'bg', 'fade'),
    E('shoot2', 19, 'fg', 'fade'),
    E('constellation-bright', 20, 'mid', 'light'),
    E('moon-gibbous', 21, 'mid', 'light'),
    E('planet2', 22, 'mid', 'light'),
    E('twinkle-rhythm', 23, 'mid', 'light'),
    E('nebula-bright', 24, 'bg', 'fade'),
    E('wisp', 25, 'bg', 'fade'),
    E('moon-near-full', 26, 'mid', 'light'),
    E('satellite', 27, 'fg', 'fade'),
    E('constellation2', 28, 'mid', 'light'),
    E('moon-full', 29, 'mid', 'light'),
    E('shoot-pair', 30, 'fg', 'fade'), E('halo-flare', 30, 'light', 'light'),
    E('planet-ring', 31, 'mid', 'light'),
    E('cluster3', 33, 'mid', 'light'),
    E('nebula-spread', 35, 'bg', 'fade'),
    E('comet-far', 37, 'fg', 'fade'),
    E('moon-cycle', 40, 'mid', 'light'),
    E('star-colors2', 41, 'mid', 'light'),
    E('planet3', 43, 'mid', 'light'),
    E('orbit-bright', 45, 'mid', 'light'),
    E('aurora-hint', 47, 'light', 'fade'),
    E('constellation-bright2', 49, 'mid', 'light'),
    E('comet', 50, 'fg', 'fade'), E('constellation3-close', 50, 'mid', 'light'),
    E('comet-linger', 52, 'fg', 'fade'),
    E('nebula-fill', 55, 'bg', 'fade'),
    E('stars-multiply', 58, 'mid', 'light'),
    E('bright-stars', 60, 'mid', 'light'),
    E('aurora-grow', 62, 'light', 'fade'),
    E('cluster4', 64, 'mid', 'light'),
    E('constellation4', 66, 'mid', 'light'),
    E('halo-wide', 69, 'light', 'fade'),
    E('sky-deepens', 71, 'bg', 'fade'),
    E('milky-dust', 73, 'bg', 'fade'),
    E('meteors', 75, 'fg', 'fade'), E('aurora-faint', 75, 'light', 'fade'),
    E('meteors2', 78, 'fg', 'fade'),
    E('galaxy-dust', 81, 'bg', 'fade'),
    E('galaxy-core', 84, 'bg', 'fade'),
    E('star-colors3', 86, 'mid', 'light'),
    E('planet2-glow', 89, 'mid', 'light'),
    E('galaxy-spiral', 92, 'bg', 'fade'),
    E('aurora-colors', 95, 'light', 'fade'),
    E('stars-thicken', 97, 'mid', 'light'),
    E('galaxy', 100, 'bg', 'bloom'), E('aurora-full', 100, 'light', 'fade'),
  ],
  creature: [
    E('nook', 0, 'bg', 'fade'), E('candle', 0, 'mid', 'light'), E('glow', 0, 'light', 'fade'), E('nest', 0, 'mid', 'fade'), E('egg', 0, 'creature', 'grow'),
    E('blanket', 1, 'fg', 'fade'),
    E('crack1', 2, 'creature', 'light'),
    E('crack2', 3, 'creature', 'light'),
    E('feathers', 4, 'mid', 'fade'),
    E('shadow-eyes', 5, 'creature', 'light'),
    E('crack-wide', 6, 'creature', 'light'),
    E('hatchling', 7, 'creature', 'bloom'), E('shell', 7, 'fg', 'fade'),
    E('smile', 8, 'creature', 'fade'),
    E('feet-tail', 9, 'creature', 'grow'),
    E('block', 10, 'fg', 'grow'),
    E('ear-tufts', 11, 'creature', 'grow'),
    E('cushion', 12, 'mid', 'grow'),
    E('tilt', 13, 'creature', 'light'),
    E('juvenile', 14, 'creature', 'bloom', false, -1), E('growth', 14, 'creature', 'grow'),
    E('window', 15, 'bg', 'fade'),
    E('sprout-pot', 16, 'fg', 'grow'),
    E('stripes', 17, 'creature', 'fade'),
    E('ball', 18, 'fg', 'light'),
    E('whiskers', 19, 'creature', 'fade'),
    E('bookshelf', 20, 'mid', 'grow'),
    E('rug', 21, 'mid', 'fade'),
    E('butterfly', 22, 'fg', 'light'),
    E('fur-tufts', 23, 'creature', 'grow'),
    E('squint', 24, 'creature', 'light'),
    E('lantern', 25, 'mid', 'light'),
    E('berries', 26, 'fg', 'light'),
    E('snail', 27, 'fg', 'fade'),
    E('scarf', 28, 'creature', 'grow', false, 1),
    E('curtains', 29, 'mid', 'fade'),
    E('adult', 30, 'creature', 'bloom', false, -1), E('poise', 30, 'creature', 'grow'),
    E('frames', 31, 'bg', 'fade'),
    E('books', 32, 'mid', 'fade'),
    E('light-string', 34, 'fg', 'light'),
    E('hammock', 35, 'mid', 'grow'),
    E('fruit-basket', 37, 'fg', 'light'),
    E('tiny-hat', 38, 'creature', 'grow'),
    E('flute', 39, 'fg', 'fade'),
    E('wink', 41, 'creature', 'light'),
    E('chimes', 42, 'fg', 'light'),
    E('curios', 43, 'mid', 'fade'),
    E('season-window', 45, 'bg', 'fade'),
    E('rug-pattern', 46, 'mid', 'fade'),
    E('wing-buds', 47, 'creature', 'grow'),
    E('aura', 49, 'light', 'light'),
    E('winged', 50, 'creature', 'bloom', false, -2), E('shimmer', 50, 'creature', 'light'), E('firefly', 50, 'fg', 'light'), E('warm-room', 50, 'bg', 'fade'),
    E('wing-feathers', 51, 'creature', 'fade'),
    E('firefly-play', 54, 'fg', 'light'),
    E('autumn', 57, 'bg', 'fade'),
    E('hover', 60, 'fg', 'light'),
    E('gift-shelf', 62, 'mid', 'grow'),
    E('wing-glow', 65, 'light', 'light'),
    E('behaviors', 68, 'fg', 'light'),
    E('calm-light', 71, 'bg', 'fade'),
    E('faint-marks', 73, 'creature', 'fade'),
    E('elder-marks', 75, 'creature', 'bloom'), E('gift-door', 75, 'fg', 'grow'),
    E('more-marks', 77, 'creature', 'fade'),
    E('lanterns-glow', 80, 'light', 'light'),
    E('eyebrows', 83, 'creature', 'fade'),
    E('sparkles', 86, 'light', 'light'),
    E('sparkles2', 89, 'light', 'light'),
    E('shell-cap', 91, 'creature', 'grow'),
    E('crest-flower', 94, 'creature', 'bloom'),
    E('charms', 97, 'creature', 'light'),
    E('elder', 100, 'creature', 'bloom'), E('ceremony', 100, 'light', 'light'),
  ],
};

/** Elements that exist on a given Streak, ordered by layer then day. */
export function elementsFor(world, streak) {
  const day = dayFor(streak);
  const list = TABLE[world] || [];
  const out = [];
  for (const layer of LAYERS) for (const el of list) if (el.layer === layer && el.at <= day) out.push(el);
  return out.sort((a, b) => LAYERS.indexOf(a.layer) - LAYERS.indexOf(b.layer) || a.z - b.z || a.at - b.at);
}

/** The elements a Press earned when the world day went from `fromDay` (exclusive) to `day` (inclusive): a range, not one day. */
export function newElementsFor(world, fromDay, day) {
  const to = dayFor(day);
  const from = dayFor(fromDay);
  return (TABLE[world] || []).filter((e) => e.at > from && e.at <= to);
}

/** The element ids earned on exactly this day. */
export const idsAt = (world, day) => (TABLE[world] || []).filter((e) => e.at === day).map((e) => e.id);

/** How much the world rests: 0 (none) to a gentle cap. A pure function of rested days. */
export function decayFor(misses) {
  const m = Math.max(0, Math.floor(Number(misses) || 0));
  if (!m) return { opacity: 0, droop: 0, clouds: 0 };
  return {
    opacity: Math.min(0.42, 0.12 + (m - 1) * 0.07),
    droop: Math.min(9, 2.5 + (m - 1) * 1.5),
    clouds: Math.min(1, 0.3 + (m - 1) * 0.2),
  };
}

const PARTICLES = {
  garden: { 7: '#8fd46a', 14: '#fff3a0', 30: '#f6a5c0', 50: '#e8832a', 75: '#ffd27a', 100: '#f9c9dc' },
  sky: { 7: '#cfd8ff', 14: '#9fb0ff', 30: '#fff1c8', 50: '#bfeaff', 75: '#ffffff', 100: '#c9a6ff' },
  // 'wake' is the sparkle burst when a resting Creature wakes after a press.
  creature: { 7: '#ffe9a8', 14: '#ffc27a', 30: '#fff1c8', 50: '#b8f0e8', 75: '#ffd27a', 100: '#f9c9dc', wake: '#ffe9a8' },
};

/** A one-time burst of particles for a Milestone: transform and opacity only, driven by CSS variables. */
export function burst(world, day, cx, cy) {
  const rng = rngFor(world, day, 'burst');
  const fill = (PARTICLES[world] || {})[day] || '#fff';
  let out = '<g class="burst">';
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + rng() * 0.5;
    const d = 40 + rng() * 40;
    out += `<circle class="bp" cx="${cx}" cy="${cy}" r="${r1(1.6 + rng() * 1.8)}" fill="${fill}" style="--dx:${r1(Math.cos(a) * d)}px;--dy:${r1(Math.sin(a) * d - 18)}px;animation-delay:${r1(i * 0.06)}s"/>`;
  }
  return out + '</g>';
}

export const BURST_AT = { garden: [150, 190], sky: [150, 110], creature: [150, 178] };

/**
 * Markup for every visible element of a world.
 * @param world 'garden' | 'sky'
 * @param draw map of element id to function(ctx) returning SVG markup
 * @param streak the Streak (day N)
 * @param opts { uid, seed, justPressed, milestone, fromDay }
 *   seed (default: the world id) keys every element's generator.
 *   fromDay is the world day before the Press. When a Press adds several world days at once (a weekly habit),
 *   only the newest element plays the press animation and the other new ones fade in quietly ("grew-quiet").
 *   A Milestone crossed in the jump takes priority: its elements play the sequence, the rest fade in quietly.
 */
export function renderLayers(world, draw, streak, opts = {}) {
  const day = dayFor(streak);
  const uid = opts.uid || world[0];
  const seed = opts.seed || world; // the habit id seeds every element, so two habits of one theme differ; the legacy habits use the theme id
  const wrap = opts.wrap || {}; // layer -> class of a group that holds that layer's elements, so one rule can move them together
  const fromDay = opts.fromDay === undefined ? day - 1 : dayFor(opts.fromDay);
  const gained = day - fromDay;
  const multi = gained > 1;
  const ms = MILESTONE_DAYS.includes(opts.milestone) && opts.milestone <= day && opts.milestone > fromDay ? opts.milestone : null;
  const newest = multi ? Math.max(-1, ...newElementsFor(world, fromDay, day).map((e) => e.at)) : day;
  const animate = !!opts.justPressed && day > 0 && gained > 0 && (streak <= MAX_DAY || opts.fromDay !== undefined);
  let out = '';
  let open = null;
  const shut = () => { if (open) { out += `</g><!--/${open}-->`; open = null; } };
  for (const el of elementsFor(world, day)) {
    const group = wrap[el.layer] || null;
    if (group !== open) { shut(); if (group) { out += `<g class="${group}">`; open = group; } }
    const isNew = el.at > fromDay && el.at <= day;
    const play = ms !== null && el.at === ms;
    const fresh = animate && isNew && (multi ? ms === null && el.at === newest : true);
    const quiet = multi && animate && isNew && !fresh && !play;
    const cls = `el e-${el.id}${el.plant ? ' plant' : ''}${fresh ? ` fresh fresh-${el.kind}` : ''}${play ? ' ms-play' : ''}${quiet ? ' grew-quiet' : ''}`;
    let body = draw[el.id]({ rng: rngFor(seed, el.at, el.id), at: el.at, uid, day });
    const off = (STILL[world] || {})[el.id];
    if (off) body = still(body, off);
    const amb = (AMBIENT[world] || {})[el.id];
    if (amb) {
      // Seeded rhythm: each element gets its own duration and phase, so neighbors never move in lockstep.
      const ar = rngFor(seed, el.at, `${el.id}:amb`);
      const t = r1(amb[1] * (0.9 + ar() * 0.25));
      const vars = `--t:${t}s;--d:${-r1(ar() * t)}s`;
      // A body that is one bare shape carries the loop itself, so it costs no extra node.
      body = /^<(path|circle|ellipse)(?![^>]*\b(?:class|style)=)[^>]*\/>$/.test(body)
        ? body.replace(/^<(\w+)/, `<$1 class="amb ${amb[0]}" style="${vars}"`)
        : `<g class="amb ${amb[0]}" style="${vars}">${body}</g>`;
    }
    out += `<g class="${cls}" data-el="${el.id}" data-at="${el.at}">${body}</g>`;
  }
  shut();
  if (streak > MAX_DAY) {
    // Past day 100 the world stays as it is; one small seeded detail changes so it never feels frozen.
    const rng = rngFor(seed, Math.floor(streak), 'extra');
    if (opts.extra) {
      out += `<g class="el e-extra" data-el="extra">${opts.extra({ rng, uid, streak: Math.floor(streak) })}</g>`;
    } else {
      const x = r1(86 + rng() * 128);
      const y = r1(world === 'sky' ? 30 + rng() * 160 : 120 + rng() * 90);
      out += `<g class="el e-extra" data-el="extra"><circle cx="${x}" cy="${y}" r="${r1(1.2 + rng())}" fill="${world === 'sky' ? '#fff' : '#f9c9dc'}" opacity=".85"/></g>`;
    }
  }
  if (ms !== null) {
    const [cx, cy] = BURST_AT[world];
    out += burst(world, ms, cx, cy);
  }
  return out;
}

/** Root attributes for ambient motion: the tier, how slowly and softly it moves while resting, and whether rare events run. */
export function ambientAttrs(streak, misses) {
  const a = ambientDecay(misses);
  return { tier: tierOf(dayFor(streak)), rare: a.rare ? '' : ' data-rare="off"', vars: `--amb-slow:${a.slow};--amb-amp:${a.amp}` };
}

const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
/** The sky-top color after the world's full-screen tints up to `day`: tints are [at, color, opacity]. */
export function topColor(base, tints, day) {
  let c = hex(base);
  for (const [at, color, op] of tints) {
    if (at > day) continue;
    const t = hex(color);
    c = c.map((v, i) => v * (1 - op) + t[i] * op);
  }
  return '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
}
