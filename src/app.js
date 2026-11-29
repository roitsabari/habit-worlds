import {
  derive, history, press, pressProgress, milestonesCrossed, milestoneToCelebrate, cleanHabitName, syntheticPresses, msUntilNextBoundary,
  scheduleChange, effectiveFrom, currentFrequency, pendingChange, gameDay, STAGES,
} from './rules.js';
import {
  frequencyLabel, unitLabel, stepWord, progressLine, backKind, defaultCount, clampCount, countWord, startLine, pendingLine,
} from './frequency.js';
import { renderGarden, gardenTopColor } from './garden.js';
import { renderSky, skyTopColor } from './sky.js';
import { renderCreature, creatureTopColor } from './creature.js';
import { renderProgress, progressSummary, streakCount } from './chart.js';
import { loadState, saveWorld } from './storage.js';
import { WORLDS, WORLD_IDS, factForMilestone } from './worlds.js';
import { decayFor, dayFor, MILESTONE_DAYS, MAX_DAY } from './scene.js';

const DEV = new URLSearchParams(location.search).get('dev') === '1';
const DAY_MS = 86400000;
const $ = (id) => document.getElementById(id);
const RENDERERS = { garden: renderGarden, sky: renderSky, creature: renderCreature };

const state = loadState();
if (!DEV) state.devOffsetDays = 0; // a dev clock offset never leaks into a normal session
let active = 'garden';
let milestoneTimer = null;
const ui = {};
for (const id of WORLD_IDS) {
  const el = document.querySelector(`.slide[data-world="${id}"]`);
  const q = (sel) => el.querySelector(sel);
  ui[id] = {
    el, statsOpen: false, returnNote: null, lastKey: '',
    body: q('.world-body'), naming: q('.naming'), name: q('.name'), renameForm: q('.rename-form'), renameInput: q('.rename-input'),
    fx: null, gear: q('.gear'), flip: q('.flip'), art: q('.art'), stats: q('.stats'), streak: q('.streak-count'), numbers: q('.numbers'), message: q('.message'), press: q('.press'), cue: q('.rest-cue'),
  };
}

const logOf = (w) => w.frequencyLog || [];
const now = () => new Date(Date.now() + (DEV ? state.devOffsetDays : 0) * DAY_MS);
const persist = (id) => {
  const ok = saveWorld(state, id);
  $('save-note').hidden = ok;
};

function restCue(id, prog) {
  const hours = msUntilNextBoundary(now()) / 3600000;
  const cfg = WORLDS[id];
  const c = cfg.restCue;
  const legacy = hours < 1 ? c.soon : (hours < 6 ? c.hours : c.night);
  const back = backKind(prog.kind, prog.daysUntilBack);
  if (prog.kind === 'day') return legacy; // once a day (or a few times a day): the Button returns at the Day Boundary
  if (back === 'tomorrow') return hours < 6 ? legacy : cfg.freqCue.tomorrow;
  return back === 'week' ? cfg.freqCue.week : cfg.freqCue.days(prog.daysUntilBack);
}

/** The line under the Button: quiet progress, then when it returns. Empty for an available once-a-day Button. */
function cueText(id, w, t) {
  const prog = pressProgress(w.presses, t, logOf(w));
  const f = { kind: prog.kind, n: prog.n };
  const parts = [progressLine(f, prog.count)];
  if (!prog.canPress) parts.push(restCue(id, prog));
  return parts.filter(Boolean).join(' \u00b7 ');
}

function renderStats(id, s) {
  const u = ui[id];
  if (!u.statsOpen) {
    u.stats.replaceChildren();
    u.stats.setAttribute('aria-hidden', 'true');
    return;
  }
  const pct = `${Math.round(s.completionRate * 100)}%`;
  const unit = unitLabel(s.frequency) ? ` <small class="unit">${unitLabel(s.frequency)}</small>` : '';
  const hist = history(state.worlds[id].presses, now(), 84, logOf(state.worlds[id]));
  const chart = renderProgress(hist);
  const progress = chart ? `<figure class="progress-wrap"><figcaption>Your progress</figcaption>${chart}<p class="soft chart-note">${progressSummary(hist)}</p></figure>` : '';
  u.stats.innerHTML = `<div class="stats-body"><dl class="stats-list"><div><dt>Current streak</dt><dd>${s.steps}${unit}</dd></div><div><dt>Longest streak</dt><dd>${s.longestStreak}${unit}</dd></div><div><dt>Completion rate</dt><dd>${pct}</dd></div></dl>${progress}</div>`;
  u.stats.setAttribute('aria-hidden', 'false');
}

// Changes whenever the Button, its progress line or its cue should be redrawn.
const stateKey = (s, prog) => `${s.today}|${prog.count}|${prog.canPress}`;

function renderWorld(id) {
  const u = ui[id];
  const w = state.worlds[id];
  const cfg = WORLDS[id];
  u.naming.hidden = !!w || !cfg.naming;
  u.body.hidden = !w;
  u.name.hidden = !w || !u.renameForm.hidden;
  if (!w) {
    if (cfg.naming) {
      u.el.querySelector('.naming-title').textContent = cfg.naming.title;
      u.el.querySelector('.naming-prompt').textContent = cfg.naming.prompt;
      u.el.querySelector('.naming-go').textContent = cfg.naming.button;
    }
    return;
  }
  const t = now();
  const s = derive(w.presses, t, logOf(w));
  const prog = pressProgress(w.presses, t, logOf(w));
  u.lastKey = stateKey(s, prog);
  u.name.textContent = w.habit;
  const sc = streakCount(s.steps, unitLabel(s.frequency), stepWord(s.frequency, s.steps));
  u.streak.hidden = !sc;
  u.streak.textContent = sc ? sc.text : '';
  if (sc && sc.unit) { const small = document.createElement('small'); small.textContent = sc.unit; u.streak.append(small); }
  if (sc) u.streak.setAttribute('aria-label', sc.label);
  // One-shot effects (press, milestone, decay and recovery previews) apply to this render only.
  const fx = u.fx || {};
  u.fx = null;
  u.art.innerHTML = RENDERERS[id](s, w.presses, id, fx);
  if (fx.relax) relaxDecay(u, s);
  u.flip.setAttribute('aria-label', `${cfg.ariaPeek}. Double tap or press Enter to peek at your numbers.`);
  u.message.textContent = (u.returnNote && s.pressedToday) ? u.returnNote : cfg.welcome(s);
  const available = prog.canPress;
  u.press.textContent = available ? 'I did it today' : 'Resting';
  u.press.setAttribute('aria-disabled', String(!available));
  u.cue.textContent = cueText(id, w, t);
  u.numbers.setAttribute('aria-pressed', String(u.statsOpen));
  renderStats(id, s);
}

// Recovery: the world was drawn with its resting overlay, now the overlay and droop fade back (CSS transitions).
function relaxDecay(u, s) {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const svg = u.art.querySelector('svg');
    if (!svg) return;
    const t = decayFor(s.misses);
    svg.style.setProperty('--droop', `${t.droop}deg`);
    const overlay = svg.querySelector('.decay');
    if (overlay) overlay.style.opacity = t.opacity;
    const clouds = svg.querySelector('.decay-clouds');
    if (clouds) clouds.style.opacity = t.clouds;
    // The Creature wakes: the sleepy classes drop (CSS fades the pose out and the creature in) and it stretches and hops.
    if (!svg.classList.contains('creature')) return;
    svg.classList.remove('rest-1', 'rest-2', 'rest-3', 'sleepy');
    svg.classList.add('woke');
    const crw = svg.querySelector('.crw');
    const done = () => svg.classList.remove('woke');
    if (crw) crw.addEventListener('animationend', done, { once: true });
    setTimeout(done, 1800); // fallback, harmless if the svg was replaced

  }));
}

const TOP_COLORS = { garden: gardenTopColor, sky: skyTopColor, creature: creatureTopColor };
const DEFAULT_TOP = { garden: '#8fb4d4', sky: '#0f1838', creature: '#34253a' };

// Browser chrome (status bar) takes the active world's sky color.
function renderThemeColor() {
  const w = state.worlds[active];
  const color = w ? TOP_COLORS[active](derive(w.presses, now(), logOf(w))) : DEFAULT_TOP[active];
  document.querySelector('meta[name="theme-color"]').setAttribute('content', color);
}

function renderDevInfo() {
  if (!DEV) return;
  $('dev-world').textContent = WORLDS[active].label;
  const w = state.worlds[active];
  if (!w) { $('dev-info').textContent = `${active}: not started`; return; }
  const s = derive(w.presses, now(), logOf(w));
  $('dev-day').value = String(dayFor(s.streak));
  $('dev-day-out').textContent = String(s.streak);
  $('dev-info').textContent = `${s.today} | ${frequencyLabel(s.frequency)} | world day ${s.streak} | steps ${s.steps} | ${WORLDS[active].stageNames[s.stageIndex]} | rested ${s.misses}`;
}

function render() {
  const started = !!state.worlds.garden;
  $('onboarding').hidden = started;
  $('home').hidden = !started;
  $('dev').hidden = !DEV;
  if (!started) {
    $('habit-input').focus();
    return;
  }
  for (const id of WORLD_IDS) renderWorld(id);
  renderDots();
  renderDevInfo();
}

function showMilestone(id, stageName, fact) {
  const box = $('milestone');
  const cfg = WORLDS[id];
  clearTimeout(milestoneTimer);
  box.classList.remove('out');
  box.dataset.world = id;
  box.replaceChildren();
  const span = document.createElement('span');
  const title = document.createElement('strong');
  title.textContent = cfg.milestoneText(stageName);
  span.append(title);
  if (fact) {
    const p = document.createElement('small');
    p.textContent = fact;
    span.append(p);
  }
  box.append(span);
  box.hidden = false;
  milestoneTimer = setTimeout(() => {
    box.classList.add('out');
    milestoneTimer = setTimeout(() => { box.hidden = true; box.classList.remove('out'); }, 800);
  }, cfg.overlayMs);
}

function onPress(id) {
  const w = state.worlds[id];
  if (!w) return;
  const t = now();
  const log = logOf(w);
  if (!pressProgress(w.presses, t, log).canPress) return;
  const before = derive(w.presses, t, log);
  w.presses = press(w.presses, t, log);
  const after = derive(w.presses, t, log);
  ui[id].returnNote = before.dimmed ? WORLDS[id].returnNote(before.regressed) : null;
  // A Press can add several world days at once. The highest unseen Milestone it crossed plays; every crossed one is marked seen.
  const m = milestoneToCelebrate(before, after, w.seenMilestones);
  ui[id].fx = { justPressed: true, fromDay: before.streak, milestone: m === null ? undefined : m, decayMisses: before.dimmed ? before.misses : undefined, relax: before.dimmed };
  for (const c of milestonesCrossed(before, after)) if (!w.seenMilestones.includes(c)) w.seenMilestones.push(c);
  if (m !== null) showMilestone(id, WORLDS[id].stageNames[STAGES.findIndex((st) => st.at === m)], factForMilestone(id, m)); // the stage of the milestone shown
  persist(id);
  render();
}

function setStats(id, open) {
  const u = ui[id];
  const w = state.worlds[id];
  if (!w) return;
  u.statsOpen = open;
  u.flip.classList.toggle('flipped', open);
  u.numbers.setAttribute('aria-pressed', String(open));
  if (open) {
    renderStats(id, derive(w.presses, now(), logOf(w)));
  } else {
    setTimeout(() => { if (state.worlds[id] && !u.statsOpen) renderStats(id, derive(state.worlds[id].presses, now(), logOf(state.worlds[id]))); }, 650);
    u.stats.setAttribute('aria-hidden', 'true');
  }
}

function wireSlide(id) {
  const u = ui[id];
  u.press.addEventListener('click', () => onPress(id));
  u.gear.addEventListener('click', () => openSheet(id));
  u.numbers.addEventListener('click', () => setStats(id, !u.statsOpen));
  u.flip.addEventListener('dblclick', () => setStats(id, !u.statsOpen));
  u.flip.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setStats(id, !u.statsOpen); }
  });
  u.name.addEventListener('click', () => {
    u.renameInput.value = state.worlds[id].habit;
    u.name.hidden = true;
    u.renameForm.hidden = false;
    u.renameInput.focus();
    u.renameInput.select();
  });
  const finish = (commit) => {
    const v = cleanHabitName(u.renameInput.value);
    if (commit && v) { state.worlds[id].habit = v; persist(id); }
    u.renameForm.hidden = true;
    u.name.hidden = false;
    render();
  };
  u.renameForm.addEventListener('submit', (e) => { e.preventDefault(); finish(true); });
  u.renameInput.addEventListener('blur', () => { if (!u.renameForm.hidden) finish(true); });
  u.renameInput.addEventListener('keydown', (e) => { if (e.key === 'Escape') finish(false); });
  u.naming.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = cleanHabitName(u.el.querySelector('.naming-input').value);
    const err = u.el.querySelector('.naming-error');
    err.textContent = WORLDS[id].naming ? WORLDS[id].naming.error : '';
    err.hidden = !!name;
    if (name) startWorld(id, name);
  });
}

function startWorld(id, habit) {
  state.worlds[id] = { habit, presses: [], seenMilestones: [] };
  ui[id].returnNote = null;
  persist(id);
  render();
}

// Which world is showing: the slide that is more than halfway into view.
function renderDots() {
  renderThemeColor();
  document.querySelectorAll('.dot').forEach((d) => {
    const on = d.dataset.dot === active;
    d.classList.toggle('active', on);
    d.setAttribute('aria-selected', String(on));
  });
}

// Settings sheet: edits the name and the frequency of one world's habit. One sheet, reused by every world.
const sheet = { el: $('sheet'), id: null, kind: 'day', n: 1, shown: { kind: 'day', n: 1 }, opener: null };

function renderSheet() {
  const w = state.worlds[sheet.id];
  if (!w) return;
  const t = now();
  const log = logOf(w);
  const active = currentFrequency(log, t);
  document.querySelectorAll('#sheet-kind input').forEach((r) => { r.checked = r.value === sheet.kind; });
  $('sheet-count').textContent = String(sheet.n);
  $('sheet-count-word').textContent = countWord(sheet.kind);
  const limits = { day: [1, 3], week: [1, 6], days: [2, 14] }[sheet.kind];
  $('sheet-minus').disabled = sheet.n <= limits[0];
  $('sheet-plus').disabled = sheet.n >= limits[1];
  const same = sheet.kind === active.kind && sheet.n === active.n;
  const pending = pendingChange(log, t);
  $('sheet-start').textContent = startLine(effectiveFrom(log, w.presses, t), gameDay(t), same, !!pending);
  $('sheet-pending').hidden = !pending;
  $('sheet-pending').textContent = pendingLine(pending, gameDay(t));
}

function openSheet(id) {
  const w = state.worlds[id];
  if (!w) return;
  const t = now();
  const log = logOf(w);
  const shown = pendingChange(log, t) || currentFrequency(log, t);
  Object.assign(sheet, { id, kind: shown.kind, n: shown.n, shown: { kind: shown.kind, n: shown.n }, opener: ui[id].gear });
  sheet.el.dataset.world = id;
  $('sheet-name').value = w.habit;
  $('sheet-name-error').hidden = true;
  renderSheet();
  sheet.el.hidden = false;
  $('sheet-name').focus();
}

function closeSheet() {
  if (sheet.el.hidden) return;
  sheet.el.hidden = true;
  if (sheet.opener) sheet.opener.focus();
}

function wireSheet() {
  document.querySelectorAll('#sheet-kind input').forEach((r) => r.addEventListener('change', () => {
    sheet.kind = r.value;
    sheet.n = r.value === sheet.shown.kind ? sheet.shown.n : defaultCount(r.value);
    renderSheet();
  }));
  $('sheet-minus').addEventListener('click', () => { sheet.n = clampCount(sheet.kind, sheet.n - 1); renderSheet(); });
  $('sheet-plus').addEventListener('click', () => { sheet.n = clampCount(sheet.kind, sheet.n + 1); renderSheet(); });
  $('sheet-close').addEventListener('click', closeSheet);
  sheet.el.addEventListener('click', (e) => { if (e.target === sheet.el) closeSheet(); });
  $('sheet-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const w = state.worlds[sheet.id];
    if (!w) return;
    const name = cleanHabitName($('sheet-name').value);
    $('sheet-name-error').hidden = !!name;
    if (!name) { $('sheet-name').focus(); return; }
    w.habit = name;
    w.frequencyLog = scheduleChange(logOf(w), { kind: sheet.kind, n: sheet.n }, w.presses, now());
    persist(sheet.id);
    closeSheet();
    render();
  });
  // Escape closes; Tab stays inside the sheet.
  document.addEventListener('keydown', (e) => {
    if (sheet.el.hidden) return;
    if (e.key === 'Escape') { e.preventDefault(); closeSheet(); return; }
    if (e.key !== 'Tab') return;
    const items = [...sheet.el.querySelectorAll('input:not([type=radio]), input[type=radio]:checked, button:not([disabled])')].filter((el) => !el.closest('[hidden]'));
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (!sheet.el.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
}

function wireWorlds() {
  const row = $('worlds');
  let queued = false;
  let settleUntil = 0; // ignore scroll-derived updates while a dot-click scroll settles
  row.addEventListener('scroll', () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      if (Date.now() < settleUntil) return;
      const i = Math.min(WORLD_IDS.length - 1, Math.max(0, Math.round(Math.abs(row.scrollLeft) / (row.clientWidth || 1))));
      if (WORLD_IDS[i] !== active) { active = WORLD_IDS[i]; renderDots(); renderDevInfo(); }
    });
  }, { passive: true });
  document.querySelectorAll('.dot').forEach((d) => d.addEventListener('click', () => {
    const i = WORLD_IDS.indexOf(d.dataset.dot);
    active = WORLD_IDS[i];
    settleUntil = Date.now() + 600;
    row.scrollTo({ left: i * row.clientWidth, behavior: 'smooth' });
    renderDots();
    renderDevInfo();
  }));
}

function wireDev() {
  if (!DEV) return;
  const shift = (n) => { state.devOffsetDays += n; persist(active); ui[active].returnNote = null; render(); };
  document.querySelectorAll('[data-shift]').forEach((b) => b.addEventListener('click', () => shift(Number(b.dataset.shift))));
  $('dev-shift-go').addEventListener('click', () => shift(parseInt($('dev-shift').value, 10) || 0));
  $('dev-streak-go').addEventListener('click', () => {
    const w = state.worlds[active];
    if (!w) return;
    const n = Math.min(10000, Math.max(0, parseInt($('dev-streak').value, 10) || 0));
    w.presses = syntheticPresses(n, now(), !$('dev-open').checked);
    delete w.frequencyLog; // synthetic presses are daily, so the dev control returns the habit to once a day
    w.seenMilestones = w.seenMilestones.filter((m) => m <= n);
    persist(active); ui[active].returnNote = null; render();
  });
  const scrub = (n) => {
    const w = state.worlds[active];
    if (!w) return;
    const day = Math.min(MAX_DAY, Math.max(0, parseInt(n, 10) || 0));
    w.presses = syntheticPresses(day, now(), true);
    delete w.frequencyLog; // the scrubber shows world days, which only match daily Presses
    ui[active].returnNote = null;
    persist(active);
    render();
  };
  const preview = (fx) => { ui[active].fx = fx; renderWorld(active); };
  let decayStep = 0;
  $('dev-day').addEventListener('input', () => scrub($('dev-day').value));
  $('dev-anim-press').addEventListener('click', () => preview({ justPressed: true }));
  $('dev-anim-milestone').addEventListener('click', () => {
    const w = state.worlds[active];
    if (!w) return;
    const cur = derive(w.presses, now(), logOf(w)).streak;
    const m = MILESTONE_DAYS.find((d) => d >= cur) || MILESTONE_DAYS[0];
    if (m !== cur) scrub(m);
    const after = derive(state.worlds[active].presses, now(), logOf(state.worlds[active]));
    ui[active].fx = { justPressed: true, milestone: m };
    renderWorld(active);
    showMilestone(active, WORLDS[active].stageNames[after.stageIndex], factForMilestone(active, m));
  });
  $('dev-anim-decay').addEventListener('click', () => { decayStep = (decayStep % 5) + 1; preview({ decayMisses: decayStep }); });
  $('dev-anim-recovery').addEventListener('click', () => preview({ decayMisses: 3, relax: true }));
  $('dev-reset').addEventListener('click', () => {
    state.worlds[active] = null;
    ui[active].statsOpen = false;
    ui[active].flip.classList.remove('flipped');
    persist(active);
    render();
  });
}

$('onboarding-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = cleanHabitName($('habit-input').value);
  $('onboarding-error').hidden = !!name;
  if (name) startWorld('garden', name);
});
// Pause every animation while the tab is hidden.
document.addEventListener('visibilitychange', () => $('app').classList.toggle('paused', document.hidden));
$('app').classList.toggle('paused', document.hidden);
WORLD_IDS.forEach(wireSlide);
wireWorlds();
wireSheet();
wireDev();
render();
setInterval(() => {
  if (!state.worlds.garden || WORLD_IDS.some((id) => !ui[id].renameForm.hidden)) return;
  for (const id of WORLD_IDS) {
    const w = state.worlds[id];
    if (!w) continue;
    const t = now();
    const s = derive(w.presses, t, logOf(w));
    const prog = pressProgress(w.presses, t, logOf(w));
    if (stateKey(s, prog) !== ui[id].lastKey) { render(); return; }
    if (!prog.canPress) ui[id].cue.textContent = cueText(id, w, t);
  }
}, 30000);

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => { /* offline support is optional */ });
}
