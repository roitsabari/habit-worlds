// Ambient motion: small constant loops that grow richer with the Streak.
// Motion hangs on elements that already exist, so a Regression removes motion together with its element.
// Everything is a pure function of the day: no clock, no Math.random. Transform and opacity only (see styles.css).

// Tier starts: 0, 1-6, 7-13, 14-29, 30-49, 50-74, 75-99, 100.
export const TIER_STARTS = [0, 1, 7, 14, 30, 50, 75, 100];

/** The ambient tier (0-7) of a day. */
export function tierOf(day) {
  let tier = 0;
  for (let i = 0; i < TIER_STARTS.length; i++) if (day >= TIER_STARTS[i]) tier = i;
  return tier;
}

// How the world moves while it rests: slower, softer, and no rare events after two rested days.
// slow multiplies durations, amp multiplies amplitude, rare says whether meteors, comets and gusts still run.
const RESTING = [
  { slow: 1, amp: 1, rare: true },
  { slow: 1.6, amp: 0.7, rare: true },
  { slow: 2.2, amp: 0.5, rare: false },
  { slow: 3, amp: 0.35, rare: false },
];
export const ambientDecay = (misses) => RESTING[Math.min(3, Math.max(0, Math.floor(Number(misses) || 0)))];

// id -> [class, base duration in seconds]. The assignment is the same on every day: an element either carries a loop or it does not,
// so the world stays cumulative (day N+1 only adds its new element). Fewer than 24 nodes ever animate at once by construction.
export const AMBIENT = {
  garden: {
    dawn: ['a-breathe', 8],
    mound: ['a-pulse', 6],
    sprout: ['a-sway', 4.6],
    'tufts-left': ['a-sway', 5.2],
    'tufts-right': ['a-sway', 5.9],
    'clover-flowers': ['a-nod', 4.2],
    'petals-ground': ['a-glint', 5.5],
    'tall-grass': ['a-wave', 4.6],
    'hill-birds': ['a-drift', 20],
    wind: ['a-gust', 26],
    'fruit-tree': ['a-sway', 8],
  },
  sky: {
    haze: ['a-breathe', 9],
    star0: ['a-glint', 5],
    constellation: ['a-glint', 6],
    moon: ['a-breathe', 9],
    'stars-multiply': ['a-glint', 3.4],
    'galaxy-core': ['a-breathe', 8],
  },
  creature: {
    'ear-tufts': ['a-nod', 5.5],
    shell: ['a-nod', 6],
    lantern: ['a-swing', 5],
    winged: ['a-flurry', 9],
    'elder-marks': ['a-glint', 5],
    ceremony: ['a-drift', 12],
  },
};

// Built-in loops of the art files that are switched off to keep the budget: the element stays, drawn at rest.
// 'hide' is for loops that are events (invisible until they play), which would otherwise sit on screen for good.
export const STILL = {
  garden: {
    wind: 'strip', butterfly2: 'strip', butterfly3: 'strip', moths: 'strip', dandelion: 'strip', mist: 'strip', 'petals-air': 'strip', 'petals-drift': 'strip',
    bees: 'strip', 'firefly-seeds': 'strip', 'leaves-fall2': 'strip', 'dusk-stars': 'strip',
  },
  sky: {
    'twinkle-rhythm': 'strip', wisp: 'strip', 'comet-far': 'strip', 'galaxy-spiral': 'strip',
  },
  creature: {
    growth: 'strip', autumn: 'strip', curtains: 'strip', squint: 'hide', butterfly: 'strip', sparkles2: 'strip', 'lanterns-glow': 'strip', hover: 'strip',
  },
};

const MOTION = /\sclass="(?:sway|flutter|bee|firefly|breathe|aurora|star|drift|orbit|spin|shoot|meteor|comet|sat|fall|ripple|bounce|crawl|twinkle|chime|sway2|cdrift|cloop|cfall|cglow2|hshadow|wag|squint|wink)"/g;

/** The body of an element with its built-in loop switched off. */
export function still(body, mode) {
  return body.replace(MOTION, mode === 'hide' ? ' class="still"' : '');
}
