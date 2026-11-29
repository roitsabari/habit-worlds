// Progress Chart: a calendar heatmap plus a thin streak line, as an inline SVG string.
// Pure function of the per-day history from rules.history(). No clock, no randomness. Calm copy only.

const W = 320;
const GAP = 3;
const CELL_MAX = 22;
const r1 = (n) => Math.round(n * 10) / 10;

function weekday(day) {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/**
 * The one stat on the main screen: the current streak number, or null while it is 0.
 * A non-daily habit adds a tiny `unit` ("wk", "x2d") and a `word` for the accessible label ("weeks").
 */
export function streakCount(streak, unit = '', word = '') {
  const n = Math.max(0, Math.floor(Number(streak) || 0));
  if (!n) return null;
  const out = { text: String(n), label: `Current streak: ${n}${word ? ` ${word}` : ''}` };
  if (unit) out.unit = unit;
  return out;
}

/** Plain-language summary, also used as the accessible name of the chart. */
export function progressSummary(history) {
  if (!Array.isArray(history) || !history.length) return '';
  const n = history.length;
  const pressed = history.filter((h) => h.pressed).length;
  const resting = history.filter((h) => h.resting).length;
  const now = history[n - 1].streak;
  const high = Math.max(...history.map((h) => h.streak));
  const partial = history.filter((h) => h.partial).length;
  const free = history.filter((h) => h.free).length;
  const span = n === 1 ? 'Your first day' : `The last ${n} days`;
  const extra = `${partial ? `, ${partial} partial` : ''}${free ? `, ${free} free` : ''}`;
  return `${span}: ${pressed} pressed, ${resting} rested${extra}. Streak is ${now}, highest in this period ${high}.`;
}

/** @param history output of rules.history(); returns '' for an empty history. */
export function renderProgress(history) {
  if (!Array.isArray(history) || !history.length) return '';
  const n = history.length;
  const offset = weekday(history[0].day);
  const cols = Math.ceil((offset + n) / 7);
  const cell = Math.min(CELL_MAX, r1((W - GAP * (cols - 1)) / cols));
  const gridH = r1(7 * cell + 6 * GAP);

  let cells = '';
  history.forEach((h, i) => {
    const slot = offset + i;
    const x = r1(Math.floor(slot / 7) * (cell + GAP));
    const y = r1((slot % 7) * (cell + GAP));
    const isToday = i === n - 1;
    const cls = h.pressed ? 'pc-on' : (h.resting ? 'pc-rest' : (h.partial ? 'pc-partial' : (h.free ? 'pc-free' : 'pc-open')));
    const today = isToday ? ' data-today="1"' : '';
    cells += `<rect class="${cls}" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="${r1(cell * 0.28)}"${today}/>`;
    // A partial day is half filled: the outline plus a filled lower half.
    if (h.partial && !h.pressed) cells += `<rect class="pc-half" x="${x}" y="${r1(y + cell / 2)}" width="${cell}" height="${r1(cell / 2)}" rx="${r1(cell * 0.2)}"/>`;
  });

  const top = gridH + 18;
  const lineH = 56;
  const pad = 8;
  const max = Math.max(1, ...history.map((h) => h.streak));
  const px = (i) => (n === 1 ? W / 2 : pad + (i * (W - 2 * pad)) / (n - 1));
  const py = (v) => r1(top + lineH - (v / max) * lineH);
  const pts = history.map((h, i) => `${r1(px(i))} ${py(h.streak)}`);
  const last = history[n - 1];
  const line = n > 1 ? `<path class="pc-line" d="M${pts.join(' L')}" fill="none" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>` : '';
  const dot = `<circle class="pc-dot" cx="${r1(px(n - 1))}" cy="${py(last.streak)}" r="4"/>`;
  const base = `<line class="pc-base" x1="0" y1="${top + lineH + 4}" x2="${W}" y2="${top + lineH + 4}" stroke-width="1"/>`;

  const legendY = top + lineH + 24;
  const legend = `<g class="pc-legend" font-size="11"><rect class="pc-on" x="0" y="${legendY - 9}" width="10" height="10" rx="3"/><text x="16" y="${legendY}">pressed</text>` +
    `<rect class="pc-rest" x="84" y="${legendY - 9}" width="10" height="10" rx="3"/><text x="100" y="${legendY}">rested</text>` +
    `<text x="${W}" y="${legendY}" text-anchor="end">streak over time</text></g>`;

  // Cell states that only non-daily habits use get their own legend row, so a daily legend is unchanged.
  const hasPartial = history.some((h) => h.partial);
  const hasFree = history.some((h) => h.free);
  let extraLegend = '';
  if (hasPartial || hasFree) {
    const y2 = legendY + 18;
    let x2 = 0;
    extraLegend = '<g class="pc-legend" font-size="11">';
    if (hasPartial) { extraLegend += `<rect class="pc-partial" x="${x2}" y="${y2 - 9}" width="10" height="10" rx="3"/><rect class="pc-half" x="${x2}" y="${y2 - 4}" width="10" height="5" rx="2"/><text x="${x2 + 16}" y="${y2}">partial</text>`; x2 += 84; }
    if (hasFree) extraLegend += `<rect class="pc-free" x="${x2}" y="${y2 - 9}" width="10" height="10" rx="3"/><text x="${x2 + 16}" y="${y2}">free day</text>`;
    extraLegend += '</g>';
  }
  const summary = progressSummary(history);
  const height = legendY + 6 + (extraLegend ? 18 : 0);
  return `<svg class="progress" viewBox="0 0 ${W} ${height}" role="img" aria-label="${summary}" xmlns="http://www.w3.org/2000/svg">` +
    `<title>${summary}</title><g>${cells}</g>` +
    `<g transform="translate(0 0)">${base}${line}${dot}</g>${legend}${extraLegend}</svg>`;
}
