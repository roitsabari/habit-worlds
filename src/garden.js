// SVG renderer: a pure function of derived state and press history. No clock, no Math.random.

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

// Palettes per Stage. Season and Golden Hour shift the whole look; a regressed garden returns to its lower palette.
const PALETTES = [
  { skyTop: '#cfe9f1', skyBot: '#eef7e6', ground: '#8fbf6a', ground2: '#76a957', soil: '#7a5b3e', leaf: '#4f9a4a', stem: '#3f8441' },
  { skyTop: '#cfe9f1', skyBot: '#eef7e6', ground: '#8fbf6a', ground2: '#76a957', soil: '#7a5b3e', leaf: '#4f9a4a', stem: '#3f8441' },
  { skyTop: '#d6e9f3', skyBot: '#f4f5e3', ground: '#93c06b', ground2: '#7aab58', soil: '#7a5b3e', leaf: '#4f9a4a', stem: '#3f8441' },
  { skyTop: '#bfe2f5', skyBot: '#fff7dc', ground: '#8cc563', ground2: '#72b250', soil: '#7a5b3e', leaf: '#47a043', stem: '#3b8a3c' },
  { skyTop: '#f4c9a0', skyBot: '#fde9c9', ground: '#c5a64e', ground2: '#b08f3c', soil: '#6e4f35', leaf: '#cf7a2f', stem: '#8a5a2b' },
  { skyTop: '#f0a56b', skyBot: '#ffe0a3', ground: '#b9a04b', ground2: '#a28738', soil: '#6a4b32', leaf: '#c98a2a', stem: '#7e5a2a' },
  { skyTop: '#a9dcf3', skyBot: '#fff4d1', ground: '#7fc15b', ground2: '#68ad48', soil: '#6e4f35', leaf: '#3f9a3f', stem: '#6b4a2c' },
];

const GROUND_Y = 236;

function leaf(x, y, size, angle, fill) {
  return `<path d="M${r1(x)} ${r1(y)} q${r1(size)} ${r1(-size)} ${r1(size * 2)} 0 q${r1(-size)} ${r1(size * 0.7)} ${r1(-size * 2)} 0z" fill="${fill}" transform="rotate(${angle} ${r1(x)} ${r1(y)})"/>`;
}

function flower(x, y, size, petal, center = '#ffd45e') {
  let out = `<g class="sway" style="transform-origin:${r1(x)}px ${r1(y + size * 2)}px">`;
  out += `<line x1="${r1(x)}" y1="${r1(y)}" x2="${r1(x)}" y2="${r1(y + size * 3)}" stroke="#3f8441" stroke-width="2"/>`;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    out += `<circle cx="${r1(x + Math.cos(a) * size)}" cy="${r1(y + Math.sin(a) * size)}" r="${r1(size * 0.7)}" fill="${petal}"/>`;
  }
  return out + `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(size * 0.6)}" fill="${center}"/></g>`;
}

function bud(x, y, size, fill) {
  return `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(size * 0.7)}" ry="${r1(size)}" fill="${fill}"/>` +
    `<path d="M${r1(x - size * 0.7)} ${r1(y + size * 0.4)} q${r1(size * 0.7)} ${r1(size * 0.6)} ${r1(size * 1.4)} 0" fill="#4f9a4a"/>`;
}

// Micro-change catalog. Each entry only appears once the Garden's Stage allows it.
const CATALOG = [
  { min: 0, draw: (x, r, p) => `<g class="sway" style="transform-origin:${r1(x)}px ${GROUND_Y + 6}px">${leaf(x, GROUND_Y + 6, 4 + r() * 3, -50 + r() * 100, p.leaf)}</g>` },
  { min: 0, draw: (x, r, p) => `<path d="M${r1(x)} ${GROUND_Y + 10} l-3 -9 M${r1(x)} ${GROUND_Y + 10} l1 -11 M${r1(x)} ${GROUND_Y + 10} l4 -8" stroke="${p.stem}" stroke-width="1.6" stroke-linecap="round" fill="none"/>` },
  { min: 0, draw: (x, r) => `<ellipse cx="${r1(x)}" cy="${GROUND_Y + 12}" rx="${r1(3 + r() * 3)}" ry="2.5" fill="#b9b2a2"/>` },
  { min: 0, draw: (x, r, p) => `<g class="sway" style="transform-origin:${r1(x)}px ${GROUND_Y + 12}px"><line x1="${r1(x)}" y1="${GROUND_Y + 12}" x2="${r1(x)}" y2="${GROUND_Y - 2}" stroke="${p.stem}" stroke-width="1.6"/>${leaf(x, GROUND_Y - 2, 3.5, -20, p.leaf)}</g>` },
  { min: 1, draw: (x, r, p) => `<g class="sway" style="transform-origin:${r1(x)}px ${GROUND_Y + 12}px"><line x1="${r1(x)}" y1="${GROUND_Y + 12}" x2="${r1(x)}" y2="${GROUND_Y - 8}" stroke="${p.stem}" stroke-width="2"/>${leaf(x, GROUND_Y - 2, 5, 25, p.leaf)}${leaf(x, GROUND_Y - 8, 5, -35, p.leaf)}</g>` },
  { min: 1, draw: (x) => `<g><rect x="${r1(x - 1.5)}" y="${GROUND_Y + 6}" width="3" height="6" fill="#efe6d2"/><path d="M${r1(x - 5)} ${GROUND_Y + 6} q5 -8 10 0z" fill="#d86a5b"/></g>` },
  { min: 2, draw: (x, r, p) => `<g class="sway" style="transform-origin:${r1(x)}px ${GROUND_Y + 12}px"><line x1="${r1(x)}" y1="${GROUND_Y + 12}" x2="${r1(x)}" y2="${GROUND_Y - 4}" stroke="${p.stem}" stroke-width="2"/>${bud(x, GROUND_Y - 6, 4 + r() * 2, '#f0a6c0')}</g>` },
  { min: 3, draw: (x, r) => flower(x, GROUND_Y - 4, 4 + r() * 2, ['#f6a5c0', '#fff3b0', '#c7a6f0', '#ffb88a'][Math.floor(r() * 4)]) },
  { min: 3, draw: (x, r) => `<g class="flutter" style="transform-origin:${r1(x)}px ${r1(120 + r() * 60)}px"><ellipse cx="${r1(x - 3)}" cy="${r1(130 + r() * 50)}" rx="3.5" ry="2.2" fill="#ffb347"/><ellipse cx="${r1(x + 3)}" cy="${r1(130 + r() * 50)}" rx="3.5" ry="2.2" fill="#ff9d2e"/></g>` },
  { min: 4, draw: (x, r) => `<circle cx="${r1(x)}" cy="${GROUND_Y + 10}" r="${r1(2.5 + r() * 1.5)}" fill="#d4682d"/>` },
];

function skyAndGround(p, stageIdx, uid) {
  const sun = stageIdx === 5
    ? `<circle cx="200" cy="190" r="26" fill="#ffd27a" opacity=".85"/>`
    : stageIdx === 4
      ? `<circle cx="204" cy="52" r="18" fill="#ffd9a8" opacity=".9"/>`
      : `<circle cx="204" cy="48" r="16" fill="#fff1b8" opacity=".9"/>`;
  return `<defs>
<linearGradient id="sky-${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.skyTop}"/><stop offset="1" stop-color="${p.skyBot}"/></linearGradient>
<filter id="soft-${uid}" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.2"/></filter>
</defs>
<rect x="-600" y="-600" width="1500" height="600" fill="${p.skyTop}"/><rect x="-600" y="0" width="1500" height="300" fill="url(#sky-${uid})"/>${sun}
<path d="M-600 ${GROUND_Y - 14} H0 Q80 ${GROUND_Y - 30} 150 ${GROUND_Y - 14} T300 ${GROUND_Y - 16} H900 V900 H-600z" fill="${p.ground2}"/>
<path d="M-600 ${GROUND_Y} H0 Q90 ${GROUND_Y - 12} 170 ${GROUND_Y} T300 ${GROUND_Y - 4} H900 V900 H-600z" fill="${p.ground}"/>`;
}

function mainPlant(s, p, uid) {
  const idx = s.stageIndex;
  const cx = 150;
  const base = GROUND_Y + 4;
  let out = `<ellipse cx="${cx}" cy="${base + 4}" rx="22" ry="7" fill="${p.soil}"/>`;
  if (idx === 0) {
    const h = 12 + Math.min(6, Math.max(1, s.streak)) * 4;
    out += `<g class="sway" style="transform-origin:${cx}px ${base}px"><line x1="${cx}" y1="${base}" x2="${cx}" y2="${base - h}" stroke="${p.stem}" stroke-width="3" stroke-linecap="round"/>${leaf(cx, base - h, 7, -40, p.leaf)}${leaf(cx, base - h + 2, 7, 40, p.leaf)}</g>`;
    return out;
  }
  if (idx <= 5) {
    const h = 90 + (idx >= 3 ? 20 : 0);
    out += `<g class="sway" style="transform-origin:${cx}px ${base}px"><path d="M${cx} ${base} q-8 ${-h * 0.5} 0 ${-h}" stroke="${p.stem}" stroke-width="5" fill="none" stroke-linecap="round"/>`;
    for (let i = 0; i < 6; i++) {
      const y = base - 14 - i * (h / 7);
      const side = i % 2 ? 1 : -1;
      out += leaf(cx + (i === 5 ? 0 : -3), y, 12 - i, side * (50 + i * 3), p.leaf);
    }
    const tipY = base - h;
    if (idx === 2) out += bud(cx, tipY - 6, 8, '#f0a6c0') + bud(cx + 14, base - h * 0.55, 6, '#f7b9cf') + bud(cx - 14, base - h * 0.4, 6, '#f7b9cf');
    if (idx >= 3) {
      out += flower(cx, tipY - 6, 10, '#f6a5c0');
      out += flower(cx + 30, base - 22, 7, '#fff3b0') + flower(cx - 32, base - 18, 7, '#c7a6f0');
      out += `<g class="bee" style="transform-origin:${cx + 40}px ${tipY}px"><ellipse cx="${cx + 40}" cy="${tipY}" rx="5" ry="3.4" fill="#ffd23f"/><line x1="${cx + 38}" y1="${tipY - 3}" x2="${cx + 38}" y2="${tipY + 3}" stroke="#333" stroke-width="1.2"/><line x1="${cx + 42}" y1="${tipY - 3}" x2="${cx + 42}" y2="${tipY + 3}" stroke="#333" stroke-width="1.2"/></g>`;
    }
    out += '</g>';
  }
  if (idx >= 4 && idx <= 5) {
    // Season turns: a pond and a small fruit tree appear.
    out += `<ellipse cx="100" cy="${GROUND_Y + 22}" rx="28" ry="9" fill="${idx === 5 ? '#e8b567' : '#7fb8d4'}" opacity=".9"/>`;
    const ripe = idx === 5 ? '#e8832a' : '#a9c24a';
    out += `<g transform="translate(-34 0)"><rect x="226" y="${GROUND_Y - 34}" width="6" height="40" fill="#6b4a2c"/><circle cx="229" cy="${GROUND_Y - 44}" r="24" fill="${p.leaf}"/>` +
      [[-10, -50], [8, -40], [-2, -34], [12, -54]].map(([dx, dy]) => `<circle cx="${229 + dx}" cy="${GROUND_Y + dy}" r="3.4" fill="${ripe}"/>`).join('') + '</g>';
  }
  if (idx === 6) {
    out = `<ellipse cx="${cx}" cy="${base + 4}" rx="34" ry="8" fill="${p.soil}"/>` +
      `<path d="M${cx - 10} ${base + 2} Q${cx - 6} ${base - 60} ${cx - 4} ${base - 100} L${cx + 6} ${base - 100} Q${cx + 8} ${base - 60} ${cx + 12} ${base + 2}z" fill="#6b4a2c"/>` +
      `<g class="sway" style="transform-origin:${cx}px ${base - 90}px"><circle cx="${cx}" cy="${base - 130}" r="52" fill="${p.leaf}"/><circle cx="${cx - 38}" cy="${base - 104}" r="32" fill="#46a244"/><circle cx="${cx + 38}" cy="${base - 104}" r="32" fill="#46a244"/>` +
      [[-22, -142], [18, -150], [30, -112], [-34, -108], [0, -120], [-4, -166]].map(([dx, dy]) => `<circle cx="${cx + dx}" cy="${base + dy}" r="4" fill="#e8532a"/>`).join('') + '</g>' +
      flower(90, GROUND_Y - 6, 6, '#f6a5c0') + flower(200, GROUND_Y - 4, 6, '#fff3b0');
  }
  if (idx === 5) {
    // Golden Hour: fireflies at dusk.
    out += [[90, 120], [110, 80], [200, 110], [210, 150], [170, 60]].map(([x, y], i) =>
      `<circle class="firefly" style="animation-delay:${i * 0.7}s" cx="${x}" cy="${y}" r="2.6" fill="#fff2a0"/>`).join('');
  }
  return out;
}

// Sealed Hint: a soft, blurred silhouette of what comes next. Never the reveal.
function sealedHint(nextIdx, uid) {
  const glow = `fill="#2f3b4a" opacity=".22" filter="url(#soft-${uid})"`;
  const shapes = {
    1: `<path d="M258 ${GROUND_Y + 6} q-6 -34 0 -62 q10 24 0 62z M258 ${GROUND_Y - 24} q-14 -12 -20 -4 q10 10 20 4z" ${glow}/>`,
    2: `<ellipse cx="258" cy="${GROUND_Y - 24}" rx="8" ry="14" ${glow}/><rect x="256" y="${GROUND_Y - 12}" width="4" height="18" ${glow}/>`,
    3: `<circle cx="258" cy="${GROUND_Y - 34}" r="12" ${glow}/><rect x="256" y="${GROUND_Y - 24}" width="4" height="30" ${glow}/>`,
    4: `<circle cx="258" cy="${GROUND_Y - 38}" r="20" ${glow}/><rect x="255" y="${GROUND_Y - 22}" width="6" height="28" ${glow}/>`,
    5: `<circle cx="258" cy="${GROUND_Y - 60}" r="18" fill="#d9902f" opacity=".3" filter="url(#soft-${uid})"/>`,
    6: `<circle cx="258" cy="${GROUND_Y - 56}" r="30" ${glow}/><rect x="253" y="${GROUND_Y - 30}" width="10" height="36" ${glow}/>`,
  };
  // Shifted into the central band that stays visible on tall phones (viewBox is cropped by `slice`).
  return `<g class="hint" aria-hidden="true"><g transform="translate(-160 0)">${shapes[nextIdx] || ''}</g></g>`;
}

function microChanges(presses, s, p) {
  let h = fnv('habit-worlds');
  let out = '';
  const list = presses.filter((d) => d <= s.today);
  list.forEach((day, i) => {
    h = fnv(day, h);
    const r = mulberry32(h);
    const entry = CATALOG[Math.floor(r() * CATALOG.length)];
    // Keep clear of the central plant (x 120..180) and the hint spot (x ~258) where possible.
    // Same random draw as before, folded into the visible side bands (x 78..118 and 182..222), clear of the plant.
    const u = r();
    const x = u < 0.5 ? 78 + u * 2 * 40 : 182 + (u - 0.5) * 2 * 40;
    if (entry.min > s.stageIndex) return;
    const fresh = i === list.length - 1 && s.pressedToday;
    const g = entry.draw(r1(x), r, p);
    out += `<g class="mc${fresh ? ' fresh' : ''}">${g}</g>`;
  });
  return out;
}

/**
 * Render the Garden as an SVG string.
 * @param s derive() output
 * @param presses press history (game days)
 * @param uid unique suffix for SVG ids, so two renders can coexist
 */
/** Top-of-sky color for a derived state, used to tint the browser chrome. */
export const gardenTopColor = (s) => PALETTES[s.stageIndex].skyTop;

export function renderGarden(s, presses, uid = 'g') {
  const p = PALETTES[s.stageIndex];
  const dim = s.regressed ? 3 : Math.min(2, s.misses);
  const filter = dim ? `style="filter:saturate(${Math.round((1 - dim * 0.22) * 100) / 100}) brightness(${Math.round((1 - dim * 0.07) * 100) / 100})"` : '';
  const droop = dim ? `transform="rotate(${dim * 2.5} 150 ${GROUND_Y})"` : '';
  const hint = s.nextStage ? sealedHint(s.stageIndex + 1, uid) : '';
  return `<svg class="garden${dim ? ' dimmed' : ''}" viewBox="0 0 300 300" preserveAspectRatio="xMidYMax slice" role="img" aria-label="Your garden, ${s.stage.name} stage${dim ? ', resting and waiting for you' : ''}" xmlns="http://www.w3.org/2000/svg" ${filter}>` +
    skyAndGround(p, s.stageIndex, uid) +
    // Scaled about the ground line so the scene fits the band a narrow phone shows (about x 80-220).
    `<g transform="translate(150 ${GROUND_Y}) scale(.85) translate(-150 -${GROUND_Y})">` + hint +
    `<g ${droop}>${mainPlant(s, p, uid)}</g>` +
    microChanges(presses, s, p) + '</g></svg>';
}
