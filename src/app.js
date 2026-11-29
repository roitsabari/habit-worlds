import { derive, press, canPress, milestoneToCelebrate, cleanHabitName, syntheticPresses, msUntilNextBoundary } from './rules.js';
import { renderGarden } from './garden.js';
import { load, save, STORAGE_KEY } from './storage.js';

const DEV = new URLSearchParams(location.search).get('dev') === '1';
const DAY_MS = 86400000;
const $ = (id) => document.getElementById(id);

let state = load();
if (state && !DEV) state.devOffsetDays = 0; // a dev clock offset never leaks into a normal session
let returnNote = null; // message set by an action this session
let statsOpen = false;
let milestoneTimer = null;
let lastKey = '';

const now = () => new Date(Date.now() + (DEV && state ? state.devOffsetDays : 0) * DAY_MS);
const persist = () => {
  const ok = save(state);
  const el = $('save-note');
  if (el) el.hidden = ok;
};

function startFresh(habit) {
  state = { habit, presses: [], seenMilestones: [], devOffsetDays: 0 };
  persist();
  render();
}

function restCue() {
  const hours = msUntilNextBoundary(now()) / 3600000;
  if (hours < 1) return 'Back very soon.';
  if (hours < 6) return 'Back in a few hours.';
  return 'Back with the next sunrise.';
}

function welcomeMessage(s) {
  if (s.pressedToday) {
    return s.nextStage
      ? 'Something is stirring in the garden. Come back to see what grows next.'
      : 'Your tree stands tall. It keeps growing, a little each day.';
  }
  if (s.regressed) return 'Welcome back. Your garden kept your place and is ready to bloom again.';
  if (s.dimmed) return 'Welcome back. Your garden has been resting, one press will brighten it.';
  if (!s.hasPressed) return 'Your seed is waiting. Plant the first day.';
  return s.nextStage ? 'Something is waiting to grow. Ready when you are.' : 'Your tree is waiting for you.';
}

function renderStats(s) {
  const el = $('stats');
  if (!statsOpen) {
    el.replaceChildren();
    el.setAttribute('aria-hidden', 'true');
    return;
  }
  const pct = `${Math.round(s.completionRate * 100)}%`;
  el.innerHTML = `<dl class="stats"><div><dt>Current streak</dt><dd>${s.streak}</dd></div><div><dt>Longest streak</dt><dd>${s.longestStreak}</dd></div><div><dt>Completion rate</dt><dd>${pct}</dd></div></dl>`;
  el.setAttribute('aria-hidden', 'false');
}

function render() {
  $('onboarding').hidden = !!state;
  $('home').hidden = !state;
  $('dev').hidden = !DEV;
  if (!state) {
    $('habit-input').focus();
    return;
  }
  const t = now();
  const s = derive(state.presses, t);
  lastKey = `${s.today}|${s.pressedToday}`;
  $('habit-name').textContent = state.habit;
  $('garden').innerHTML = renderGarden(s, state.presses);
  $('message').textContent = (returnNote && s.pressedToday) ? returnNote : welcomeMessage(s);
  const btn = $('press');
  const available = canPress(state.presses, t);
  btn.textContent = available ? 'I did it today' : 'Resting';
  btn.setAttribute('aria-disabled', String(!available));
  $('rest-cue').textContent = available ? '' : restCue();
  renderStats(s);
  if (DEV) {
    $('dev-info').textContent = `${s.today} | streak ${s.streak} | ${s.stage.name} | misses ${s.misses}`;
  }
}

function showMilestone(stageName) {
  const box = $('milestone');
  clearTimeout(milestoneTimer);
  box.classList.remove('out');
  box.innerHTML = `<span>Your garden reached ${stageName}</span>`;
  box.hidden = false;
  milestoneTimer = setTimeout(() => {
    box.classList.add('out');
    milestoneTimer = setTimeout(() => { box.hidden = true; box.classList.remove('out'); }, 800);
  }, 2400);
}

function onPress() {
  if (!state) return;
  const t = now();
  if (!canPress(state.presses, t)) return;
  const before = derive(state.presses, t);
  state.presses = press(state.presses, t);
  const after = derive(state.presses, t);
  returnNote = before.dimmed
    ? (before.regressed
      ? 'Welcome back. Your garden is glowing again and will grow from here.'
      : 'Welcome back. Your garden is bright again.')
    : null;
  const m = milestoneToCelebrate(before, after, state.seenMilestones);
  if (m !== null) {
    state.seenMilestones.push(m);
    showMilestone(after.stage.name);
  }
  persist();
  render();
}

function setStats(open) {
  if (!state) return;
  statsOpen = open;
  $('flip').classList.toggle('flipped', open);
  if (open) {
    renderStats(derive(state.presses, now()));
  } else {
    setTimeout(() => { if (state && !statsOpen) renderStats(derive(state.presses, now())); }, 650);
    $('stats').setAttribute('aria-hidden', 'true');
  }
}

function wireGesture() {
  const flip = $('flip');
  let x0 = null;
  flip.addEventListener('pointerdown', (e) => { x0 = e.clientX; });
  flip.addEventListener('pointerup', (e) => {
    if (x0 !== null && Math.abs(e.clientX - x0) > 50) setStats(!statsOpen);
    x0 = null;
  });
  flip.addEventListener('pointercancel', () => { x0 = null; });
  flip.addEventListener('dblclick', () => setStats(!statsOpen));
  flip.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setStats(!statsOpen); }
  });
}

function wireRename() {
  const nameBtn = $('habit-name');
  const form = $('rename-form');
  const input = $('rename-input');
  nameBtn.addEventListener('click', () => {
    input.value = state.habit;
    nameBtn.hidden = true;
    form.hidden = false;
    input.focus();
    input.select();
  });
  const finish = (commit) => {
    const v = cleanHabitName(input.value);
    if (commit && v) { state.habit = v; persist(); }
    form.hidden = true;
    nameBtn.hidden = false;
    render();
  };
  form.addEventListener('submit', (e) => { e.preventDefault(); finish(true); });
  input.addEventListener('blur', () => { if (!form.hidden) finish(true); });
  input.addEventListener('keydown', (e) => { if (e.key === 'Escape') finish(false); });
}

function wireDev() {
  if (!DEV) return;
  const shift = (n) => { if (!state) return; state.devOffsetDays += n; persist(); returnNote = null; render(); };
  document.querySelectorAll('[data-shift]').forEach((b) => b.addEventListener('click', () => shift(Number(b.dataset.shift))));
  $('dev-shift-go').addEventListener('click', () => shift(parseInt($('dev-shift').value, 10) || 0));
  $('dev-streak-go').addEventListener('click', () => {
    if (!state) return;
    const n = Math.min(10000, Math.max(0, parseInt($('dev-streak').value, 10) || 0));
    state.presses = syntheticPresses(n, now(), !$('dev-open').checked);
    state.seenMilestones = state.seenMilestones.filter((m) => m <= n);
    persist(); returnNote = null; render();
  });
  $('dev-reset').addEventListener('click', () => {
    state = null; statsOpen = false; $('flip').classList.remove('flipped');
    try { localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
    render();
  });
}

$('onboarding-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = cleanHabitName($('habit-input').value);
  $('onboarding-error').hidden = !!name;
  if (name) startFresh(name);
});
$('press').addEventListener('click', onPress);
wireGesture();
wireRename();
wireDev();
render();
setInterval(() => {
  if (!state || !$('rename-form').hidden) return;
  const s = derive(state.presses, now());
  const key = `${s.today}|${s.pressedToday}`;
  if (key !== lastKey) { lastKey = key; render(); return; }
  if (s.pressedToday) $('rest-cue').textContent = restCue();
}, 30000);

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('./sw.js').catch(() => { /* offline support is optional */ });
}
