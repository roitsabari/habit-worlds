import {
  derive, press, pressProgress, milestonesCrossed, milestoneToCelebrate, cleanHabitName, syntheticPresses, msUntilNextBoundary,
  scheduleChange, effectiveFrom, currentFrequency, pendingChange, gameDay, addDays, settledThrough, STAGES,
} from './rules.js';
import {
  frequencyLabel, unitLabel, stepWord, progressLine, backKind, defaultCount, clampCount, countWord, startLine, pendingLine,
} from './frequency.js';
import { streakCount } from './chart.js';
import { buildStats, renderStatsHtml } from './stats.js';
import { loadState, saveHabit, addHabit, deleteHabit } from './store.js';
import { WORLDS, factForMilestone } from './worlds.js';
import { decayFor, dayFor, MILESTONE_DAYS, MAX_DAY } from './scene.js';
import { createHabit, removeHabit, deleteCopy, dotWindow, dotLabel, defaultTheme, MAX_HABITS } from './habits.js';
import { applyLate, windowOpen } from './late.js';
import { checkInTarget, checkInView, pressOn } from './avoid.js';
import { buildIcs, defaultReminderTime, reminderFileName } from './reminder.js';
import { renderHabitArt, renderThemePreview, habitTopColor, DEFAULT_TOP } from './art.js';

const DEV = new URLSearchParams(location.search).get('dev') === '1';
const DAY_MS = 86400000;
const $ = (id) => document.getElementById(id);

const state = loadState();
if (!DEV) state.devOffsetDays = 0; // a dev clock offset never leaks into a normal session
let active = state.habits.length ? state.habits[0].id : null; // the habit showing, by id
let milestoneTimer = null;
const ui = {}; // habit id -> its slide's elements

const habitOf = (id) => state.habits.find((h) => h.id === id) || null;
const indexOf = (id) => state.habits.findIndex((h) => h.id === id);
// Only the active habit and its neighbors draw their world; the others keep a plain themed slide until a swipe nears them.
const isNear = (id) => active !== null && Math.abs(indexOf(id) - indexOf(active)) <= 1;
const rand = () => {
  try { return crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296; } catch { return Math.random(); }
};

/** Builds a slide for a habit from the template and wires it. */
function makeSlide(h) {
  const el = document.getElementById('slide-tpl').content.firstElementChild.cloneNode(true);
  el.dataset.world = h.theme;
  el.dataset.id = h.id;
  el.setAttribute('aria-label', WORLDS[h.theme].label);
  const q = (sel) => el.querySelector(sel);
  ui[h.id] = {
    el, statsOpen: false, returnNote: null, lastKey: '', artOn: false,
    body: q('.world-body'), name: q('.name'), renameForm: q('.rename-form'), renameInput: q('.rename-input'),
    fx: null, gear: q('.gear'), add: q('.add'), flip: q('.flip'), art: q('.art'), stats: q('.stats'), streak: q('.streak-count'), numbers: q('.numbers'), message: q('.message'), press: q('.press'), cue: q('.rest-cue'),
  };
  wireSlide(h.id);
  return el;
}

/** Makes the slides match the habit list: new ones are added, deleted ones removed, order follows the list. */
function syncSlides() {
  const row = $('worlds');
  for (const id of Object.keys(ui)) if (!habitOf(id)) { ui[id].el.remove(); delete ui[id]; }
  state.habits.forEach((h, i) => {
    if (!ui[h.id]) makeSlide(h);
    if (row.children[i] !== ui[h.id].el) row.insertBefore(ui[h.id].el, row.children[i] || null);
  });
  if (!habitOf(active)) active = state.habits.length ? state.habits[0].id : null;
}

const logOf = (w) => w.frequencyLog || [];
const isAvoid = (w) => w.type === 'avoid';
const deriveOf = (w, t) => derive(w.presses, t, logOf(w), { type: w.type });
const progOf = (w, t) => pressProgress(w.presses, t, logOf(w), { type: w.type });
const now = () => new Date(Date.now() + (DEV ? state.devOffsetDays : 0) * DAY_MS);
const persist = (id) => {
  const ok = saveHabit(state, id);
  $('save-note').hidden = ok;
};

function restCue(theme, prog) {
  const hours = msUntilNextBoundary(now()) / 3600000;
  const cfg = WORLDS[theme];
  const c = cfg.restCue;
  const legacy = hours < 1 ? c.soon : (hours < 6 ? c.hours : c.night);
  const back = backKind(prog.kind, prog.daysUntilBack);
  if (prog.kind === 'day') return legacy; // once a day (or a few times a day): the Button returns at the Day Boundary
  if (back === 'tomorrow') return hours < 6 ? legacy : cfg.freqCue.tomorrow;
  return back === 'week' ? cfg.freqCue.week : cfg.freqCue.days(prog.daysUntilBack);
}

/** The line under the Button: quiet progress, then when it returns. Empty for an available once-a-day Button. */
function cueText(w, t) {
  if (isAvoid(w)) return checkInView(w.presses, t, w.habit).prompt;
  const prog = progOf(w, t);
  const f = { kind: prog.kind, n: prog.n };
  const parts = [progressLine(f, prog.count)];
  if (!prog.canPress) parts.push(restCue(w.theme, prog));
  return parts.filter(Boolean).join(' \u00b7 ');
}

function renderStats(id, s) {
  const u = ui[id];
  if (!u.statsOpen) {
    u.stats.replaceChildren();
    u.stats.setAttribute('aria-hidden', 'true');
    u.statsHtml = '';
    return;
  }
  const w = habitOf(id);
  const html = renderStatsHtml(buildStats(w.presses, now(), logOf(w), { stageNames: WORLDS[w.theme].stageNames, type: w.type, latePresses: w.latePresses || [] }));
  u.stats.setAttribute('aria-hidden', 'false');
  if (html === u.statsHtml) return; // nothing changed: keep the scroll position and the selected mark
  const top = u.stats.scrollTop;
  u.stats.innerHTML = html;
  u.statsHtml = html;
  u.stats.scrollTop = top;
  if (u.statsSel) selectMark(u, u.statsSel);
  else if (u.statsNote) { const out = u.stats.querySelector('[data-detail-out]'); if (out) out.textContent = u.statsNote; }
}

/** Shows one detail line for the tapped day or week; a second tap on the same mark clears nothing, it just stays. */
function selectMark(u, key) {
  const out = u.stats.querySelector('[data-detail-out]');
  const el = [...u.stats.querySelectorAll('[data-key]')].find((e) => e.dataset.key === key);
  if (!out || !el) { u.statsSel = null; return; }
  if (key !== u.statsSel) u.statsNote = ''; // a note about a late log is said once, next to the day it fixed
  const row = u.stats.querySelector('[data-late-row]');
  if (row) row.hidden = el.dataset.late !== '1'; // the "Log yesterday" action belongs to yesterday's mark
  u.stats.querySelectorAll('[data-key].sel').forEach((e) => { e.classList.remove('sel'); e.setAttribute('aria-pressed', 'false'); });
  el.classList.add('sel');
  el.setAttribute('aria-pressed', 'true');
  out.textContent = u.statsNote ? `${el.dataset.detail} ${u.statsNote}` : el.dataset.detail;
  u.statsSel = key;
}

// Changes whenever the Button, its progress line or its cue should be redrawn.
// It also changes when a late window closes or an Avoid check-in changes hands, so the stats and the Button stay current.
const stateKey = (w, t) => {
  const prog = progOf(w, t);
  const target = isAvoid(w) ? checkInTarget(w.presses, t) : null;
  return `${gameDay(t)}|${prog.count}|${prog.canPress}|${settledThrough(t, 'do')}|${windowOpen(t)}|${target ? target.kind : ''}`;
};

function renderWorld(id) {
  const u = ui[id];
  const w = habitOf(id);
  const cfg = WORLDS[w.theme];
  u.name.hidden = !u.renameForm.hidden;
  const t = now();
  const s = deriveOf(w, t);
  const prog = progOf(w, t);
  u.lastKey = stateKey(w, t);
  u.name.textContent = w.habit;
  const sc = streakCount(s.steps, unitLabel(s.frequency), stepWord(s.frequency, s.steps));
  u.streak.hidden = !sc;
  u.streak.textContent = sc ? sc.text : '';
  if (sc && sc.unit) { const small = document.createElement('small'); small.textContent = sc.unit; u.streak.append(small); }
  if (sc) u.streak.setAttribute('aria-label', sc.label);
  // One-shot effects (press, milestone, decay and recovery previews) apply to this render only.
  const fx = u.fx || {};
  u.fx = null;
  u.artOn = isNear(id);
  if (u.artOn) {
    u.art.innerHTML = renderHabitArt(w, s, w.presses, fx);
    if (fx.relax) relaxDecay(u, s);
  } else {
    u.art.replaceChildren();
  }
  u.flip.setAttribute('aria-label', `${cfg.ariaPeek}. Double tap or press Enter to peek at your numbers.`);
  // An Avoid check-in presses yesterday, so for Avoid "answered" counts as pressed for the world's message.
  const answered = s.pressedToday || (isAvoid(w) && w.presses.includes(addDays(s.today, -1)));
  u.message.textContent = (u.returnNote && answered) ? u.returnNote : cfg.welcome(answered === s.pressedToday ? s : { ...s, pressedToday: true });
  let available = prog.canPress;
  let label = available ? 'I did it today' : 'Resting';
  if (isAvoid(w)) { const v = checkInView(w.presses, t, w.habit); available = v.available; label = v.label; }
  u.press.textContent = label;
  u.press.setAttribute('aria-disabled', String(!available));
  u.cue.textContent = cueText(w, t);
  u.numbers.setAttribute('aria-pressed', String(u.statsOpen));
  renderStats(id, s);
}

/** Draws or clears the worlds whose distance from the active habit changed. */
function refreshNear() {
  for (const h of state.habits) if (ui[h.id] && ui[h.id].artOn !== isNear(h.id)) renderWorld(h.id);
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

// Browser chrome (status bar) takes the active habit's sky color, tinted like its world.
function renderThemeColor() {
  const w = habitOf(active);
  const color = w ? habitTopColor(w, deriveOf(w, now())) : DEFAULT_TOP.garden;
  document.querySelector('meta[name="theme-color"]').setAttribute('content', color);
}

function renderDevInfo() {
  if (!DEV) return;
  const w = habitOf(active);
  $('dev-world').textContent = w ? `${WORLDS[w.theme].label}: ${w.habit}` : 'none';
  if (!w) { $('dev-info').textContent = 'no habits'; return; }
  const s = deriveOf(w, now());
  $('dev-day').value = String(dayFor(s.streak));
  $('dev-day-out').textContent = String(s.streak);
  $('dev-info').textContent = `${s.today} | ${frequencyLabel(s.frequency)} | world day ${s.streak} | steps ${s.steps} | ${WORLDS[w.theme].stageNames[s.stageIndex]} | rested ${s.misses}`;
}

function render() {
  $('dev').hidden = !DEV;
  syncSlides();
  for (const h of state.habits) renderWorld(h.id);
  renderDots();
  renderDevInfo();
  if (!state.habits.length && sheet.el.hidden) openCreate(true); // never a blank screen
}

function showMilestone(id, stageName, fact) {
  const box = $('milestone');
  const cfg = WORLDS[habitOf(id).theme];
  clearTimeout(milestoneTimer);
  box.classList.remove('out');
  box.dataset.world = cfg.id;
  box.dataset.habit = id;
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
  const w = habitOf(id);
  if (!w) return;
  const t = now();
  const log = logOf(w);
  let target = null; // an Avoid check-in presses yesterday (the morning ritual) or today (from 20:00), a live Press either way
  if (isAvoid(w)) { target = checkInTarget(w.presses, t); if (!target) return; } else if (!progOf(w, t).canPress) return;
  const before = deriveOf(w, t);
  w.presses = target ? pressOn(w.presses, target.day) : press(w.presses, t, log);
  const after = deriveOf(w, t);
  ui[id].returnNote = before.dimmed ? WORLDS[w.theme].returnNote(before.regressed) : null;
  // A Press can add several world days at once. The highest unseen Milestone it crossed plays; every crossed one is marked seen.
  const m = milestoneToCelebrate(before, after, w.seenMilestones);
  ui[id].fx = { justPressed: true, fromDay: before.streak, milestone: m === null ? undefined : m, decayMisses: before.dimmed ? before.misses : undefined, relax: before.dimmed };
  for (const c of milestonesCrossed(before, after)) if (!w.seenMilestones.includes(c)) w.seenMilestones.push(c);
  if (m !== null) showMilestone(id, WORLDS[w.theme].stageNames[STAGES.findIndex((st) => st.at === m)], factForMilestone(w.theme, m)); // the stage of the milestone shown
  persist(id);
  render();
}

/**
 * A late log for yesterday from the stats layer. It is a normal Press for the rules, so it keeps the streak and advances the
 * world, but it plays no press animation and no overlay: milestones it crosses are marked seen quietly and named in the detail line.
 */
function onLate(id) {
  const w = habitOf(id);
  if (!w) return;
  const t = now();
  const res = applyLate(w.presses, w.latePresses || [], t, logOf(w), w.type);
  if (!res) { renderStats(id, deriveOf(w, t)); return; } // the window closed or the quota is used: refresh so the stale action goes
  const before = deriveOf(w, t);
  w.presses = res.presses;
  w.latePresses = res.latePresses;
  const after = deriveOf(w, t);
  const crossed = milestonesCrossed(before, after);
  for (const c of crossed) if (!w.seenMilestones.includes(c)) w.seenMilestones.push(c);
  const u = ui[id];
  u.statsNote = crossed.length ? `Yesterday took your world to ${WORLDS[w.theme].stageNames[STAGES.findIndex((st) => st.at === crossed[crossed.length - 1])]}.` : '';
  persist(id);
  render(); // no `fx`: nothing animates
  const sel = u.stats.querySelector('[data-key].sel') || u.stats.querySelector('[data-back]');
  if (sel) sel.focus({ preventScroll: true });
}

function setStats(id, open) {
  const u = ui[id];
  const w = habitOf(id);
  if (!w) return;
  u.statsOpen = open;
  u.flip.classList.toggle('flipped', open);
  u.el.classList.toggle('stats-open', open);
  u.numbers.setAttribute('aria-pressed', String(open));
  if (open) {
    u.statsSel = null;
    u.statsNote = '';
    u.statsHtml = '';
    renderStats(id, deriveOf(w, now()));
    u.stats.scrollTop = 0;
    const back = u.stats.querySelector('[data-back]');
    if (back) back.focus({ preventScroll: true });
  } else {
    if (u.stats.contains(document.activeElement)) u.flip.focus({ preventScroll: true });
    setTimeout(() => { const h = habitOf(id); if (h && ui[id] && !u.statsOpen) renderStats(id, deriveOf(h, now())); }, 650);
    u.stats.setAttribute('aria-hidden', 'true');
  }
}

function wireSlide(id) {
  const u = ui[id];
  u.press.addEventListener('click', () => onPress(id));
  u.gear.addEventListener('click', () => openEdit(id, u.gear));
  u.add.addEventListener('click', () => openCreate(false, u.add));
  u.numbers.addEventListener('click', () => setStats(id, !u.statsOpen));
  // A double tap on a history mark only selects it; anywhere else on the world or the open layer it flips.
  u.flip.addEventListener('dblclick', (e) => { if (e.target.closest('[data-key], [data-back], .st-cal, .st-rows, .st-detail, .st-late, .st-yday')) return; setStats(id, !u.statsOpen); });
  u.flip.addEventListener('keydown', (e) => {
    if (e.target !== u.flip) return; // Enter on a mark or the Back button belongs to that control
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setStats(id, !u.statsOpen); }
  });
  u.stats.addEventListener('click', (e) => {
    if (e.target.closest('[data-back]')) { setStats(id, false); return; }
    if (e.target.closest('[data-late-go]')) { onLate(id); return; }
    const mark = e.target.closest('[data-key]');
    if (mark) selectMark(u, mark.dataset.key);
  });
  u.name.addEventListener('click', () => {
    u.renameInput.value = habitOf(id).habit;
    u.name.hidden = true;
    u.renameForm.hidden = false;
    u.renameInput.focus();
    u.renameInput.select();
  });
  const finish = (commit) => {
    if (!habitOf(id)) return;
    const v = cleanHabitName(u.renameInput.value);
    if (commit && v) { habitOf(id).habit = v.slice(0, 40); persist(id); }
    u.renameForm.hidden = true;
    u.name.hidden = false;
    render();
  };
  u.renameForm.addEventListener('submit', (e) => { e.preventDefault(); finish(true); });
  u.renameInput.addEventListener('blur', () => { if (!u.renameForm.hidden) finish(true); });
  u.renameInput.addEventListener('keydown', (e) => { if (e.key === 'Escape') finish(false); });
}

// Pagination: a window of at most seven dots that follows the active habit.
function renderDots() {
  renderThemeColor();
  const row = $('dots');
  const n = state.habits.length;
  const at = indexOf(active);
  row.replaceChildren(...dotWindow(n, at).map(({ index, small }) => {
    const h = state.habits[index];
    const d = document.createElement('button');
    d.type = 'button';
    d.className = `dot${index === at ? ' active' : ''}${small ? ' small' : ''}`;
    d.setAttribute('role', 'tab');
    d.dataset.theme = h.theme;
    d.dataset.id = h.id;
    d.setAttribute('aria-label', dotLabel(h, index, n));
    d.setAttribute('aria-selected', String(index === at));
    return d;
  }));
}

let settleUntil = 0; // ignore scroll-derived updates while a programmatic scroll settles
function goTo(id, smooth) {
  const row = $('worlds');
  const i = indexOf(id);
  if (i < 0) return;
  active = id;
  settleUntil = Date.now() + (smooth ? 600 : 100);
  row.scrollTo({ left: i * row.clientWidth, behavior: smooth ? 'smooth' : 'auto' });
  refreshNear();
  renderDots();
  renderDevInfo();
}

// One bottom sheet serves four states: create (theme, name, frequency), edit (name, frequency, Delete), confirm Delete and the cap note.
const sheet = { el: $('sheet'), mode: null, id: null, theme: 'garden', type: 'do', remindTouched: false, kind: 'day', n: 1, shown: { kind: 'day', n: 1 }, opener: null, busy: false, full: false, previews: false };
const SHEET_PANELS = { create: 'sheet-form', edit: 'sheet-form', confirm: 'sheet-confirm', cap: 'sheet-cap' };

function setMode(mode) {
  sheet.mode = mode;
  for (const id of new Set(Object.values(SHEET_PANELS))) $(id).hidden = SHEET_PANELS[mode] !== id;
  const create = mode === 'create';
  $('sheet-themes').hidden = !create;
  $('sheet-delete').hidden = mode !== 'edit';
  $('sheet-pending').hidden = create;
  $('sheet-remind-row').hidden = create; // the reminder belongs to an existing habit
  $('sheet-save').textContent = create ? 'Start' : 'Save';
  $('sheet-close').textContent = create ? 'Cancel' : 'Close';
  $('sheet-title').textContent = { create: sheet.full ? 'Start a habit' : 'New habit', edit: 'Habit settings', confirm: 'Delete this habit', cap: 'New habit' }[mode];
}

function fillPreviews() {
  if (sheet.previews) return;
  sheet.previews = true;
  const p = syntheticPresses(7, now(), true);
  const s = derive(p, now(), []);
  document.querySelectorAll('.tile-art').forEach((el) => { el.innerHTML = renderThemePreview(el.dataset.theme, s); });
}

function renderSheet() {
  const t = now();
  const avoid = sheet.type === 'avoid';
  document.querySelectorAll('#sheet-type input').forEach((r) => { r.checked = r.value === sheet.type; });
  $('sheet-kind').hidden = avoid; // Avoid is once a day, so "How often" is hidden
  $('sheet-stepper').hidden = avoid;
  document.querySelectorAll('#sheet-kind input').forEach((r) => { r.checked = r.value === sheet.kind; });
  $('sheet-count').textContent = String(sheet.n);
  $('sheet-count-word').textContent = countWord(sheet.kind);
  const limits = { day: [1, 3], week: [1, 6], days: [2, 14] }[sheet.kind];
  $('sheet-minus').disabled = sheet.n <= limits[0];
  $('sheet-plus').disabled = sheet.n >= limits[1];
  if (sheet.mode === 'create') {
    sheet.el.dataset.world = sheet.theme;
    document.querySelectorAll('#sheet-themes input').forEach((r) => { r.checked = r.value === sheet.theme; });
    $('sheet-name-label').textContent = WORLDS[sheet.theme].naming.prompt;
    $('sheet-save').textContent = WORLDS[sheet.theme].naming.button;
    $('sheet-start').textContent = 'Starts today.';
    return;
  }
  const w = habitOf(sheet.id);
  if (!w) return;
  const log = logOf(w);
  const cur = currentFrequency(log, t);
  const same = sheet.kind === cur.kind && sheet.n === cur.n;
  const pending = pendingChange(log, t);
  $('sheet-start').textContent = startLine(effectiveFrom(log, w.presses, t), gameDay(t), same, !!pending);
  $('sheet-pending').hidden = !pending;
  $('sheet-pending').textContent = pendingLine(pending, gameDay(t));
}

function showSheet(opener) {
  sheet.opener = opener || null;
  sheet.el.classList.toggle('full', sheet.full);
  sheet.el.hidden = false;
}

/** Opens the create sheet, or the cap note when 12 habits exist. `full` is the empty state: no Cancel, no way out but Start. */
function openCreate(full, opener) {
  sheet.full = !!full;
  sheet.busy = false;
  $('sheet-save').disabled = false;
  if (state.habits.length >= MAX_HABITS) {
    setMode('cap');
    $('sheet-cap-text').textContent = `You're keeping ${MAX_HABITS} habits, the most Habit Worlds holds. Remove one in its settings to make room.`;
    sheet.el.dataset.world = habitOf(active).theme;
    showSheet(opener);
    $('sheet-cap-close').focus();
    return;
  }
  fillPreviews();
  Object.assign(sheet, { id: null, theme: defaultTheme(state.habits), type: 'do', keep: null, kind: 'day', n: 1, shown: { kind: 'day', n: 1 } });
  setMode('create');
  $('sheet-name').value = '';
  $('sheet-name-error').hidden = true;
  renderSheet();
  showSheet(opener);
  $('sheet-name').focus();
}

function openEdit(id, opener) {
  const w = habitOf(id);
  if (!w) return;
  const t = now();
  const log = logOf(w);
  const shown = pendingChange(log, t) || currentFrequency(log, t);
  sheet.full = false;
  Object.assign(sheet, { id, type: isAvoid(w) ? 'avoid' : 'do', kind: shown.kind, n: shown.n, shown: { kind: shown.kind, n: shown.n }, remindTouched: false, keep: null });
  $('sheet-remind-time').value = defaultReminderTime(sheet.type);
  $('sheet-remind-note').textContent = '';
  sheet.el.dataset.world = w.theme;
  setMode('edit');
  $('sheet-name-label').textContent = 'Habit name';
  $('sheet-name').value = w.habit;
  $('sheet-name-error').hidden = true;
  renderSheet();
  showSheet(opener);
  $('sheet-name').focus();
}

function closeSheet() {
  if (sheet.el.hidden || sheet.full) return; // the empty state has no way out but Start
  sheet.el.hidden = true;
  if (sheet.opener && sheet.opener.isConnected) sheet.opener.focus();
}

function submitSheet() {
  const name = cleanHabitName($('sheet-name').value);
  $('sheet-name-error').textContent = sheet.mode === 'create' ? WORLDS[sheet.theme].naming.error : 'Give your habit a name.';
  $('sheet-name-error').hidden = !!name;
  if (!name) { $('sheet-name').focus(); return; }
  if (sheet.mode === 'create') {
    if (sheet.busy) return;
    const made = createHabit(state.habits, { theme: sheet.theme, name, frequency: { kind: sheet.kind, n: sheet.n }, type: sheet.type, now: now(), rand });
    if (!made) return;
    sheet.busy = true; // a double tap creates one habit
    $('sheet-save').disabled = true;
    state.habits = made.habits;
    $('save-note').hidden = addHabit(state, made.habit);
    sheet.full = false;
    sheet.el.hidden = true;
    active = made.habit.id;
    render();
    goTo(made.habit.id, true);
    return;
  }
  const w = habitOf(sheet.id);
  if (!w) return;
  w.habit = name.slice(0, 40);
  if (sheet.type === 'avoid') w.type = 'avoid'; else delete w.type; // history is kept either way; Do is stored as no type
  w.frequencyLog = scheduleChange(logOf(w), { kind: sheet.kind, n: sheet.n }, w.presses, now());
  persist(sheet.id);
  closeSheet();
  render();
}

function confirmDelete() {
  const id = sheet.id;
  const w = habitOf(id);
  if (!w) return;
  const { habits, next } = removeHabit(state.habits, id);
  $('save-note').hidden = deleteHabit(state, id);
  state.habits = habits;
  const box = $('milestone');
  if (box.dataset.habit === id) { clearTimeout(milestoneTimer); box.hidden = true; box.classList.remove('out'); }
  sheet.el.hidden = true;
  active = next;
  render();
  if (next) goTo(next, false);
}

function wireSheet() {
  document.querySelectorAll('#sheet-type input').forEach((r) => r.addEventListener('change', () => {
    sheet.type = r.value;
    if (r.value === 'avoid') { sheet.keep = { kind: sheet.kind, n: sheet.n }; sheet.kind = 'day'; sheet.n = 1; } else { const k = sheet.keep || sheet.shown; sheet.kind = k.kind; sheet.n = k.n; sheet.keep = null; }
    if (!sheet.remindTouched) $('sheet-remind-time').value = defaultReminderTime(sheet.type);
    renderSheet();
  }));
  $('sheet-remind-time').addEventListener('input', () => { sheet.remindTouched = true; });
  // Downloads one local .ics file. Nothing is stored or sent; the calendar app takes it from there.
  $('sheet-remind').addEventListener('click', () => {
    const w = habitOf(sheet.id);
    if (!w) return;
    const ics = buildIcs({ id: w.id, name: w.habit, time: $('sheet-remind-time').value, type: sheet.type, now: new Date(), url: location.href.split(/[?#]/)[0] });
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = reminderFileName(w.id);
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    $('sheet-remind-note').textContent = 'Your reminder file is ready. Open it to add the reminder to your calendar.';
  });
  document.querySelectorAll('#sheet-kind input').forEach((r) => r.addEventListener('change', () => {
    sheet.kind = r.value;
    sheet.n = r.value === sheet.shown.kind ? sheet.shown.n : defaultCount(r.value);
    renderSheet();
  }));
  document.querySelectorAll('#sheet-themes input').forEach((r) => r.addEventListener('change', () => { sheet.theme = r.value; renderSheet(); }));
  $('sheet-minus').addEventListener('click', () => { sheet.n = clampCount(sheet.kind, sheet.n - 1); renderSheet(); });
  $('sheet-plus').addEventListener('click', () => { sheet.n = clampCount(sheet.kind, sheet.n + 1); renderSheet(); });
  $('sheet-close').addEventListener('click', closeSheet);
  $('sheet-cap-close').addEventListener('click', closeSheet);
  $('sheet-delete').addEventListener('click', () => {
    const w = habitOf(sheet.id);
    if (!w) return;
    setMode('confirm');
    $('sheet-confirm-text').textContent = deleteCopy(w, deriveOf(w, now()));
    $('sheet-keep').focus();
  });
  $('sheet-keep').addEventListener('click', () => { openEdit(sheet.id, sheet.opener); });
  $('sheet-delete-go').addEventListener('click', confirmDelete);
  // Outside tap closes, except while a new habit has a name typed (a stray tap must not lose it).
  sheet.el.addEventListener('click', (e) => {
    if (e.target !== sheet.el) return;
    if (sheet.mode === 'create' && $('sheet-name').value.trim()) return;
    closeSheet();
  });
  $('sheet-form').addEventListener('submit', (e) => { e.preventDefault(); submitSheet(); });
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

// Escape returns from the stats layer to the world, unless the sheet is open or a name is being typed.
function wireStatsEscape() {
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !$('sheet').hidden) return;
    const u = active && ui[active];
    if (!u || !u.statsOpen || (e.target && e.target.closest && e.target.closest('input, textarea'))) return;
    e.preventDefault();
    setStats(active, false);
  });
}

function wireWorlds() {
  const row = $('worlds');
  let queued = false;
  row.addEventListener('scroll', () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      if (Date.now() < settleUntil || !state.habits.length) return;
      const i = Math.min(state.habits.length - 1, Math.max(0, Math.round(Math.abs(row.scrollLeft) / (row.clientWidth || 1))));
      if (state.habits[i].id !== active) { active = state.habits[i].id; refreshNear(); renderDots(); renderDevInfo(); }
    });
  }, { passive: true });
  $('dots').addEventListener('click', (e) => {
    const d = e.target.closest('.dot');
    if (d) goTo(d.dataset.id, true);
  });
}

function wireDev() {
  if (!DEV) return;
  const shift = (n) => { state.devOffsetDays += n; if (active) persist(active); if (active) ui[active].returnNote = null; render(); };
  document.querySelectorAll('[data-shift]').forEach((b) => b.addEventListener('click', () => shift(Number(b.dataset.shift))));
  $('dev-shift-go').addEventListener('click', () => shift(parseInt($('dev-shift').value, 10) || 0));
  $('dev-streak-go').addEventListener('click', () => {
    const w = habitOf(active);
    if (!w) return;
    const n = Math.min(10000, Math.max(0, parseInt($('dev-streak').value, 10) || 0));
    w.presses = syntheticPresses(n, now(), !$('dev-open').checked);
    delete w.frequencyLog; // synthetic presses are daily, so the dev control returns the habit to once a day
    delete w.latePresses;
    w.seenMilestones = w.seenMilestones.filter((m) => m <= n);
    persist(active); ui[active].returnNote = null; render();
  });
  const scrub = (n) => {
    const w = habitOf(active);
    if (!w) return;
    const day = Math.min(MAX_DAY, Math.max(0, parseInt(n, 10) || 0));
    w.presses = syntheticPresses(day, now(), true);
    delete w.frequencyLog; // the scrubber shows world days, which only match daily Presses
    delete w.latePresses;
    ui[active].returnNote = null;
    persist(active);
    render();
  };
  const preview = (fx) => { if (!habitOf(active)) return; ui[active].fx = fx; renderWorld(active); };
  let decayStep = 0;
  $('dev-day').addEventListener('input', () => scrub($('dev-day').value));
  $('dev-anim-press').addEventListener('click', () => preview({ justPressed: true }));
  $('dev-anim-milestone').addEventListener('click', () => {
    const w = habitOf(active);
    if (!w) return;
    const cur = deriveOf(w, now()).streak;
    const m = MILESTONE_DAYS.find((d) => d >= cur) || MILESTONE_DAYS[0];
    if (m !== cur) scrub(m);
    const after = deriveOf(w, now());
    ui[active].fx = { justPressed: true, milestone: m };
    renderWorld(active);
    showMilestone(active, WORLDS[w.theme].stageNames[after.stageIndex], factForMilestone(w.theme, m));
  });
  $('dev-anim-decay').addEventListener('click', () => { decayStep = (decayStep % 5) + 1; preview({ decayMisses: decayStep }); });
  $('dev-anim-recovery').addEventListener('click', () => preview({ decayMisses: 3, relax: true }));
  // Dev only: removes the active habit without the confirmation Delete asks for.
  $('dev-reset').addEventListener('click', () => {
    const id = active;
    if (!habitOf(id)) return;
    const { habits, next } = removeHabit(state.habits, id);
    deleteHabit(state, id);
    state.habits = habits;
    active = next;
    render();
    if (next) goTo(next, false);
  });
}

// Pause every animation while the tab is hidden.
document.addEventListener('visibilitychange', () => $('app').classList.toggle('paused', document.hidden));
$('app').classList.toggle('paused', document.hidden);
wireWorlds();
wireSheet();
wireStatsEscape();
wireDev();
render();
setInterval(() => {
  if (!state.habits.length || state.habits.some((h) => ui[h.id] && !ui[h.id].renameForm.hidden)) return;
  for (const w of state.habits) {
    const t = now();
    const prog = progOf(w, t);
    if (stateKey(w, t) !== ui[w.id].lastKey) { render(); return; }
    if (isAvoid(w) || !prog.canPress) ui[w.id].cue.textContent = cueText(w, t);
  }
}, 30000);

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => { /* offline support is optional */ });
}
