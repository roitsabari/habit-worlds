import { WORLDS } from './worlds.js';

// Night Sky SVG renderer: a pure function of derived state and press history. No clock, no Math.random.

function fnv(str, h = 2166136261) {
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(a) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const r1 = (n) => Math.round(n * 10) / 10;

// The sky is never fully dark: even the darkest stop stays a deep blue.
const PALETTES = [
  { top: '#16245a', bot: '#2c3f80' },
  { top: '#172662', bot: '#304585' },
  { top: '#1a2566', bot: '#36408a' },
  { top: '#18266a', bot: '#3d4c95' },
  { top: '#1e2468', bot: '#52428f' },
  { top: '#16256a', bot: '#34498f' },
  { top: '#17235f', bot: '#33387f' },
];

const STARS = [[50, 60, 1.8], [90, 42, 2.2], [130, 70, 1.8], [170, 50, 2.4], [215, 78, 1.8], [250, 46, 2], [30, 120, 1.5], [75, 150, 1.6], [120, 112, 1.6], [200, 135, 1.8], [262, 112, 1.5], [150, 20, 1.6]];

function stars(idx, dimLevel, uid) {
  const count = idx === 0 ? 4 : STARS.length;
  let out = '';
  for (let i = 0; i < count; i++) {
    const [x, y, r] = STARS[i];
    out += `<circle class="star" style="animation-delay:${r1(i * 0.45)}s" cx="${x}" cy="${y}" r="${r}" fill="#fff6d8"/>`;
  }
  if (idx >= 1) {
    out += `<path d="M${STARS[0][0]} ${STARS[0][1]} L${STARS[1][0]} ${STARS[1][1]} L${STARS[2][0]} ${STARS[2][1]} L${STARS[3][0]} ${STARS[3][1]} L${STARS[4][0]} ${STARS[4][1]} L${STARS[5][0]} ${STARS[5][1]} M${STARS[2][0]} ${STARS[2][1]} L${STARS[8][0]} ${STARS[8][1]}" stroke="#cfd8ff" stroke-width=".8" stroke-opacity=".55" fill="none"/>`;
  }
  // Scaled about the center so the whole field stays inside the band a narrow phone shows (about x 80-220 on a tall phone).
  return `<g id="stars-${uid}" opacity="${r1(1 - dimLevel * 0.17)}"><g transform="translate(150 40) scale(.6) translate(-150 -40)">${out}</g></g>`;
}

function orbit(idx, frozen) {
  if (idx < 2 || idx > 5) return '';
  const cls = frozen ? 'orbit frozen' : 'orbit';
  return `<g transform="translate(150 134) scale(1 .35)">` +
    `<circle r="62" fill="none" stroke="#b9c4ff" stroke-opacity=".4" stroke-width="1"/>` +
    `<g class="${cls}" style="transform-origin:0 0"><ellipse cx="62" cy="0" rx="7" ry="20" fill="#e8a76b"/></g></g>` +
    `<circle cx="150" cy="134" r="5" fill="#ffd98a"/>`;
}

function moon(idx) {
  if (idx < 3) return '';
  return `<circle cx="205" cy="56" r="26" fill="#fff6d0" opacity=".12"/>` +
    `<circle cx="205" cy="56" r="15" fill="#f6efd2"/><circle cx="211" cy="52" r="13" fill="#2d3f80" opacity=".28"/>`;
}

function shooting(idx) {
  if (idx === 3) return `<line class="shoot" x1="70" y1="80" x2="100" y2="92" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>`;
  if (idx === 5) {
    return [[60, 40, 0], [160, 30, 1.4], [210, 90, 2.6]].map(([x, y, d]) =>
      `<line class="meteor" style="animation-delay:${d}s" x1="${x}" y1="${y}" x2="${x + 26}" y2="${y + 14}" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/>`).join('');
  }
  return '';
}

function comet(idx, uid) {
  if (idx !== 4) return '';
  return `<defs><linearGradient id="tail-${uid}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#bfe6ff" stop-opacity="0"/><stop offset="1" stop-color="#ffffff"/></linearGradient></defs>` +
    `<g class="comet"><rect x="-70" y="-2.5" width="70" height="5" rx="2.5" fill="url(#tail-${uid})"/><circle r="5" fill="#fff"/></g>`;
}

function aurora(idx, uid) {
  if (idx === 5) return `<ellipse cx="150" cy="190" rx="120" ry="16" fill="#5fe3b0" opacity=".12" filter="url(#soft-${uid})"/>`;
  if (idx === 6) {
    return `<g class="aurora"><path d="M-300 200 H0 Q70 120 150 170 T300 140 H600 V210 H-300z" fill="#4fe0a8" opacity=".28" filter="url(#soft-${uid})"/>` +
      `<path d="M-300 214 H0 Q90 160 170 196 T300 170 H600 V224 H-300z" fill="#8a7bff" opacity=".24" filter="url(#soft-${uid})"/></g>`;
  }
  return '';
}

function galaxy(idx) {
  if (idx !== 6) return '';
  let dots = '';
  for (let i = 0; i < 28; i++) {
    const a = i * 0.55;
    const d = 6 + i * 2.4;
    dots += `<circle cx="${r1(150 + Math.cos(a) * d)}" cy="${r1(104 + Math.sin(a) * d * 0.45)}" r="${r1(1 + (i % 3) * 0.4)}" fill="#fff"/>`;
  }
  return `<g transform="rotate(-18 150 104)"><ellipse cx="150" cy="104" rx="84" ry="32" fill="#a8a2ff" opacity=".22"/>` +
    `<ellipse cx="150" cy="104" rx="52" ry="19" fill="#d9c8ff" opacity=".3"/><ellipse cx="150" cy="104" rx="14" ry="8" fill="#fff3c6" opacity=".9"/>${dots}</g>`;
}

// Sealed Hint: a soft, blurred suggestion of what comes next. Never the reveal.
function sealedHint(nextIdx, uid) {
  const glow = `fill="#dfe6ff" opacity=".18" filter="url(#soft-${uid})"`;
  const shapes = {
    1: `<path d="M214 150 L246 132 L268 150" stroke="#dfe6ff" stroke-width="3" fill="none" opacity=".2" filter="url(#soft-${uid})"/>`,
    2: `<ellipse cx="236" cy="156" rx="30" ry="10" fill="none" stroke="#dfe6ff" stroke-width="3" opacity=".2" filter="url(#soft-${uid})"/>`,
    3: `<circle cx="205" cy="56" r="16" ${glow}/>`,
    4: `<ellipse cx="226" cy="150" rx="26" ry="4" ${glow}/>`,
    5: `<ellipse cx="150" cy="186" rx="70" ry="10" fill="#5fe3b0" opacity=".16" filter="url(#soft-${uid})"/>`,
    6: `<ellipse cx="150" cy="104" rx="60" ry="22" ${glow}/>`,
  };
  return `<g class="hint" aria-hidden="true"><g transform="translate(${nextIdx === 3 ? 0 : -45} 0)">${shapes[nextIdx] || ''}</g></g>`;
}

function clouds(level) {
  if (!level) return '';
  const spots = [[60, 70, 1], [210, 120, 1], [130, 40, 2], [40, 150, 2], [240, 60, 3], [150, 110, 3], [90, 190, 3]];
  const opacity = [0, 0.32, 0.5, 0.72][level];
  const count = [0, 2, 4, 7][level];
  let out = '';
  spots.slice(0, count).forEach(([x, y], i) => {
    const w = 34 + level * 8;
    out += `<g class="cloud" style="animation-delay:${r1(-i * 3)}s" opacity="${opacity}" fill="#b4bcd8">` +
      `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${r1(w * 0.3)}"/><ellipse cx="${x - w * 0.4}" cy="${y - 6}" rx="${r1(w * 0.5)}" ry="${r1(w * 0.28)}"/><ellipse cx="${x + w * 0.35}" cy="${y - 8}" rx="${r1(w * 0.45)}" ry="${r1(w * 0.28)}"/></g>`;
  });
  return out;
}

// Micro-change catalog. An entry only appears once the Stage allows it; the pick never depends on the Stage.
const CATALOG = [
  { min: 0, draw: (x, y, r) => `<circle class="star" cx="${x}" cy="${y}" r="${r1(0.9 + r() * 1.1)}" fill="#fff6d8"/>` },
  { min: 0, draw: (x, y) => `<path d="M${x - 3} ${y} H${x + 3} M${x} ${y - 3} V${y + 3}" stroke="#fff6d8" stroke-width="1" stroke-linecap="round"/>` },
  { min: 0, draw: (x, y, r) => `<ellipse cx="${x}" cy="${y}" rx="${r1(5 + r() * 5)}" ry="2" fill="#cfd8ff" opacity=".25"/>` },
  { min: 1, draw: (x, y) => `<circle cx="${x}" cy="${y}" r="1.4" fill="#fff6d8"/><circle cx="${r1(x + 9)}" cy="${r1(y + 5)}" r="1.1" fill="#fff6d8"/><line x1="${x}" y1="${y}" x2="${r1(x + 9)}" y2="${r1(y + 5)}" stroke="#cfd8ff" stroke-opacity=".5" stroke-width=".7"/>` },
  { min: 2, draw: (x, y) => `<circle cx="${x}" cy="${y}" r="2" fill="#ffc98a"/><circle cx="${x}" cy="${y}" r="4.2" fill="none" stroke="#ffc98a" stroke-opacity=".35" stroke-width=".7"/>` },
  { min: 3, draw: (x, y) => `<line x1="${x}" y1="${y}" x2="${r1(x + 12)}" y2="${r1(y + 5)}" stroke="#fff" stroke-width="1.1" stroke-linecap="round" opacity=".8"/>` },
  { min: 4, draw: (x, y, r) => `<ellipse cx="${x}" cy="${y}" rx="${r1(8 + r() * 6)}" ry="4" fill="#b58cff" opacity=".22" transform="rotate(${Math.round(r() * 60 - 30)} ${x} ${y})"/>` },
];

function microChanges(presses, s) {
  let h = fnv('night-sky');
  let out = '';
  const list = presses.filter((d) => d <= s.today);
  list.forEach((day, i) => {
    h = fnv(day, h);
    const r = mulberry32(h);
    const entry = CATALOG[Math.floor(r() * CATALOG.length)];
    const u = r();
    const x = r1(78 + u * 144); // folded into the band visible on tall phones
    const y = r1(12 + r() * 190);
    if (entry.min > s.stageIndex) return;
    const fresh = i === list.length - 1 && s.pressedToday;
    out += `<g class="mc${fresh ? ' fresh' : ''}">${entry.draw(x, y, r)}</g>`;
  });
  return out;
}

/** Top-of-sky color for a derived state, used to tint the browser chrome. */
export const skyTopColor = (s) => PALETTES[s.stageIndex].top;

/**
 * Render the Night Sky as an SVG string.
 * @param s derive() output
 * @param presses press history (game days)
 * @param uid unique suffix for SVG ids, so two renders can coexist
 */
export function renderSky(s, presses, uid = 's') {
  const idx = s.stageIndex;
  const p = PALETTES[idx];
  const level = s.regressed ? 3 : Math.min(2, s.misses);
  const filter = level ? `style="filter:brightness(${r1((1 - level * 0.06) * 100) / 100})"` : '';
  const hint = s.nextStage ? sealedHint(idx + 1, uid) : '';
  return `<svg class="sky${level ? ' dimmed' : ''}" viewBox="0 0 300 300" preserveAspectRatio="xMidYMax slice" role="img" aria-label="Your night sky, ${WORLDS.sky.stageNames[idx]} stage${level ? ', cloudy and waiting for you' : ''}" xmlns="http://www.w3.org/2000/svg" ${filter}>` +
    `<defs><linearGradient id="sky-${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.top}"/><stop offset="1" stop-color="${p.bot}"/></linearGradient>` +
    `<filter id="soft-${uid}" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="3"/></filter></defs>` +
    `<rect x="-600" y="-600" width="1500" height="600" fill="${p.top}"/><rect x="-600" y="0" width="1500" height="300" fill="url(#sky-${uid})"/>` +
    aurora(idx, uid) + galaxy(idx) + hint + stars(idx, level, uid) + orbit(idx, s.regressed) + moon(idx) +
    shooting(idx) + comet(idx, uid) + microChanges(presses, s) + clouds(level) +
    `<path d="M-600 262 H0 Q70 236 140 256 T300 244 H900 V900 H-600z" fill="#0f1838"/></svg>`;
}
