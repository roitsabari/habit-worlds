// Stats layer: a pure view model and an HTML builder for the flipped "Numbers" face. No DOM, no storage, no clock:
// `now` is always an argument. Everything is derived from press history and the frequency log (rules.js), so no stored
// data changes. All stats copy lives here, and it is warm: periods without a Press are "rested", never anything harsher.

import {
  derive, history, periodHistory, gameDay, addDays, diffDays, weekday, stageIndexForStreak, msUntilNextBoundary,
  STAGES, DAY_BOUNDARY_HOUR, REGRESS_EVERY_MISSES,
} from './rules.js';
import { stepWord, frequencyLabel } from './frequency.js';
import { lateStatus, quotaLine, CLOSED_LINE } from './late.js';

/** History reaches back at most this many calendar weeks (the current one included). */
export const HISTORY_WEEKS = 26;

const DAY_ABBR = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DAY_LETTER = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const parts = (day) => day.split('-').map(Number);
const fmtDay = (day) => { const [, m, d] = parts(day); return `${DAY_ABBR[weekday(day)]} ${d} ${MONTHS[m - 1]}`; };
const monthDay = (day) => { const [, m, d] = parts(day); return `${MONTHS[m - 1]} ${d}`; };
const sundayOf = (day) => addDays(day, -weekday(day));
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** "Dec 6-12" within a month, "Nov 29 - Dec 5" across months, "Dec 6" for one day. */
export function rangeLabel(start, end) {
  if (start === end) return monthDay(start);
  const [, m1] = parts(start);
  const [, m2, d2] = parts(end);
  return m1 === m2 ? `${monthDay(start)}–${d2}` : `${monthDay(start)} – ${MONTHS[m2 - 1]} ${d2}`;
}

/** "in 17 h" or "in 40 min" until the next Day Boundary. */
function untilBoundary(now) {
  const min = Math.max(1, Math.ceil(msUntilNextBoundary(now) / 60000));
  return min >= 60 ? `in ${Math.floor(min / 60)} h` : `in ${min} min`;
}

const inDays = (n) => (n <= 1 ? 'tomorrow' : `in ${n} days`);

/** What a Regression did to the world, in words, or '' when the world did not step back. */
function stepBack(p, names) {
  if (!(p.world < p.worldBefore)) return '';
  const idx = stageIndexForStreak(p.world);
  return stageIndexForStreak(p.worldBefore) > idx ? `your world eased back to ${names[idx]}` : `your world rests at ${names[idx]}`;
}

// ---------------------------------------------------------------------------------------------
// View model
// ---------------------------------------------------------------------------------------------

const GENERIC_NAMES = STAGES.map((s) => s.name);

function periodCard(cur, now, today) {
  const card = { kind: cur.kind, title: '', sub: '', dots: null };
  if (cur.kind === 'day') {
    const once = cur.goal === 1;
    card.title = cur.done ? (once ? 'Done today' : `All ${cur.goal} done today`) : (once ? 'Today is open' : `${cur.count} of ${cur.goal} today`);
    card.check = cur.done;
    const fresh = `A fresh day begins at ${DAY_BOUNDARY_HOUR} am, ${untilBoundary(now)}.`;
    card.sub = cur.done ? fresh : `${once ? 'One press keeps your world growing.' : 'Every press helps your world grow.'} ${fresh}`;
    if (!once) card.dots = Array.from({ length: cur.goal }, (_, i) => ({ letter: String(i + 1), state: i < cur.count ? 'on' : 'open', label: `Press ${i + 1} ${i < cur.count ? 'done' : 'still open'}` }));
  } else if (cur.kind === 'week') {
    const left = cur.goal - cur.count;
    card.title = `${cur.count} of ${cur.goal} this week`;
    card.check = cur.done;
    const sunday = sundayOf(cur.start);
    const mine = new Set(cur.days);
    card.dots = Array.from({ length: 7 }, (_, i) => {
      const d = addDays(sunday, i);
      const state = mine.has(d) ? 'on' : (d < cur.start || d > cur.end ? 'na' : (d === today ? 'open today' : 'open'));
      return { letter: DAY_LETTER[i], state: d === today && state === 'on' ? 'on today' : state, label: `${DAY_NAMES[i]} ${mine.has(d) ? 'pressed' : (d === today ? 'today' : 'open')}` };
    });
    const remaining = diffDays(today, cur.end) + 1;
    const begins = weekday(cur.end) === 6 ? `A fresh week begins Sunday, ${inDays(remaining)}.` : `This rhythm changes ${inDays(remaining)}.`;
    const lead = cur.done ? 'This week is complete.' : `${left === 1 ? 'One more press finishes' : `${left} more presses finish`} the week.`;
    card.sub = `${cur.grace ? 'A grace week: this one is on the house. ' : ''}${lead} ${begins}`;
  } else {
    const length = diffDays(cur.start, cur.end) + 1;
    const remaining = diffDays(today, cur.end) + 1;
    card.title = cur.done ? 'Done for this block' : 'This block is open';
    card.check = cur.done;
    card.sub = `Day ${diffDays(cur.start, today) + 1} of ${length} in this block. ${cur.done ? 'Rest easy. ' : 'One press finishes it. '}A fresh block begins ${inDays(remaining)}.`;
  }
  return card;
}

function journey(s, names) {
  const idx = s.stageIndex;
  const out = { stageName: names[idx], world: s.streak, full: !s.nextStage };
  if (!s.nextStage) {
    out.title = names[idx];
    out.sub = 'Your world is fully grown';
    out.now = 1; out.max = 1; out.pct = 100;
    out.foot = `Day ${s.streak}. It keeps growing a little each day.`;
    return out;
  }
  const from = s.stage.at;
  const to = s.nextStage.at;
  const at = Math.max(s.streak, from); // a world still at day 0 reads as the start of Seed, so the text and the bar agree
  const into = at - from;
  out.title = names[idx];
  out.sub = `${plural(to - at, 'day', 'days')} to ${names[idx + 1]}`;
  out.now = into; out.max = to - from; out.pct = Math.round((into / (to - from)) * 100);
  out.foot = `Day ${at} of ${to} · ${names[idx + 1]} at day ${to}`;
  return out;
}

/**
 * The story of one day. `ctx` is only set for a late day (`late`) and for yesterday (`yesterday`: the late status, `avoid`),
 * so every other day reads exactly as before.
 */
function dayDetail(h, p, today, names, ctx = {}) {
  const when = h.day === today ? `${fmtDay(h.day)} (today)` : fmtDay(h.day);
  const st = ctx.yesterday;
  const closed = st && st.reason === 'closed' ? ` ${CLOSED_LINE}` : '';
  const openNote = st && st.open && !ctx.avoid ? (st.reason === 'quota' ? ` ${quotaLine(0)}` : ' Open until 12:00.') : '';
  if (h.pressed) {
    const all = p.goal > 1 ? `All ${p.goal} presses done. ` : 'Pressed. ';
    return `${when} · ${ctx.late ? 'Logged late. ' : ''}${all}Streak was ${plural(p.steps, 'day', 'days')}.`;
  }
  if (h.partial) return `${when} · Partly done: ${p.count} of ${p.goal} presses. A full set counts toward your streak.${openNote}${closed}`;
  if (h.resting) {
    const back = stepBack(p, names);
    return (back
      ? `${when} · A rested day. After ${REGRESS_EVERY_MISSES} rested days in a row ${back}. Your longest streak stays.`
      : `${when} · A rested day. Your world kept your place.`) + closed;
  }
  if (h.day !== today && st) {
    if (ctx.avoid) return `${when} · Waiting for your check-in.`;
    return `${when} ·${openNote || ' Still open.'}`;
  }
  return `${when} · Today is open. One press keeps your world growing.`;
}

const lateIn = (p, lateSet) => new Set(p.days.filter((d) => lateSet.has(d))).size;

function periodDetail(p, names, lateSet = new Set()) {
  const n = lateIn(p, lateSet);
  const tail = n ? ` ${n === 1 ? 'One day was' : `${n} days were`} logged late.` : '';
  return periodDetailBase(p, names) + tail;
}

function periodDetailBase(p, names) {
  const label = rangeLabel(p.start, p.end);
  const unit = p.kind === 'week' ? 'week' : 'block';
  const word = stepWord({ kind: p.kind, n: p.n }, p.steps);
  const head = p.kind === 'week' ? `${label} \u00b7 ${p.count} of ${p.goal}` : label;
  if (p.current) {
    if (p.done) return `${head} \u00b7 This ${unit} is complete. Streak is ${p.steps} ${word}.`;
    const left = p.goal - p.count;
    return p.kind === 'week'
      ? `${head} so far. ${left === 1 ? 'One more press finishes' : `${left} more presses finish`} this week.`
      : `${head} \u00b7 This block is open. One press finishes it.`;
  }
  if (p.done) return `${head} \u00b7 ${p.kind === 'week' ? 'Completed' : 'Done'}${p.grace ? ' in your grace week' : ''}. Streak was ${p.steps} ${word}.`;
  if (p.unsettled) return `${head} \u00b7 Still open until 12:00 today. Nothing is decided yet.`;
  if (p.grace) return `${head} \u00b7 A grace week: the first week of a new rhythm is never counted against you.`;
  const back = stepBack(p, names);
  return `${head} \u00b7 A rested ${unit}${back ? `: ${back}, and your longest streak stays` : ': your world kept your place'}.`;
}

function periodRow(p, today, names, lateSet = new Set()) {
  let state = 'rest';
  if (p.current) state = 'current';
  else if (p.done) state = 'on';
  else if (p.unsettled) state = 'open';
  else if (p.grace) state = 'grace';
  const word = p.kind === 'week' ? 'week' : 'block';
  const result = { current: `This ${word}`, on: p.kind === 'week' ? 'Completed' : 'Done', open: 'Still open', grace: 'Grace week', rest: `Rested ${word}` }[state];
  const first = p.kind === 'week' ? sundayOf(p.start) : p.start;
  const length = p.kind === 'week' ? 7 : diffDays(p.start, p.end) + 1;
  const mine = new Set(p.days);
  const dots = Array.from({ length }, (_, i) => {
    const d = addDays(first, i);
    return { on: mine.has(d), late: mine.has(d) && lateSet.has(d), na: d < p.start || d > p.end || d > today };
  });
  const count = p.kind === 'week' ? `${p.count} of ${p.goal}` : '';
  const chip = [count, state === 'current' && p.done ? `Done · ${result}` : result].filter(Boolean).join(' · ');
  return { key: `p:${p.start}`, kind: p.kind, state, label: rangeLabel(p.start, p.end), dots, chip, detail: periodDetail(p, names, lateSet) };
}

function dayRows(segDays, histMap, dayMap, today, names, late) {
  // Sunday-to-Saturday rows, newest first, from the first to the last day of the segment.
  const first = segDays[0];
  const last = segDays[segDays.length - 1];
  const inSeg = new Set(segDays);
  const rows = [];
  for (let sun = sundayOf(first); sun <= last; sun = addDays(sun, 7)) {
    const cells = [];
    for (let i = 0; i < 7; i++) {
      const d = addDays(sun, i);
      if (!inSeg.has(d)) { cells.push({ blank: true, day: d }); continue; }
      const h = histMap.get(d);
      const p = dayMap.get(d);
      const isLate = h.pressed && late.set.has(d);
      const state = isLate ? 'late' : (h.pressed ? 'on' : (h.partial ? 'part' : (h.resting ? 'rest' : 'open')));
      const word = { on: 'pressed', late: 'logged late', part: 'partly done', rest: 'rested', open: 'open' }[state];
      const isY = d === late.st.day;
      const cell = { key: `d:${d}`, day: d, n: parts(d)[2], state, today: d === today, label: `${fmtDay(d)}, ${d === today ? 'today, ' : ''}${word}`, detail: dayDetail(h, p, today, names, { late: isLate, yesterday: isY ? late.st : null, avoid: late.avoid }) };
      if (isY && late.st.eligible) cell.late = true;
      cells.push(cell);
    }
    const [, m, d] = parts(sun);
    rows.push({ sunday: sun, month: sun === sundayOf(first) || d <= 7 ? MONTHS[m - 1] : '', cells });
  }
  return rows.reverse();
}

const RHYTHM = { day: 'Daily rhythm', week: 'Weekly rhythm', days: 'Rhythm of day blocks' };

function summaryText(periods, segsKind, histCells, today, lateSet) {
  const last = periods[periods.length - 1];
  if (segsKind === 'day') {
    let cells = histCells.filter((c) => c.day <= today).slice(-8);
    const todayCell = cells[cells.length - 1];
    if (todayCell && todayCell.day === today && !todayCell.pressed && !todayCell.partial) cells = cells.slice(0, -1);
    cells = cells.slice(-7);
    const n = cells.length;
    const pressed = cells.filter((c) => c.pressed).length;
    if (!n) return 'Your story has just begun. Come back tomorrow to see it grow.';
    if (n === 1) return pressed ? 'You pressed on your first day. Your world has begun to grow.' : 'Your first day is a quiet one. Your world is waiting for you.';
    const g = last.goal;
    const any = cells.filter((c) => c.pressed || c.partial).length;
    if (!any) return 'Your world is resting and keeping your place. One press today starts it growing again.';
    const lateN = cells.filter((c) => c.pressed && lateSet.has(c.day)).length;
    const lateNote = lateN ? ` ${lateN} of those ${lateN === 1 ? 'was' : 'were'} logged late.` : '';
    if (pressed === n) return `You ${g > 1 ? `finished all ${g} presses` : 'pressed'} on all of the last ${n} days.${lateNote} Your world is growing well.`;
    const lead = g > 1 ? `You pressed on ${any} of the last ${n} days${pressed ? ` and finished all ${g} presses on ${pressed}` : ''}.` : `You pressed ${pressed} of the last ${n} days.`;
    return `${lead}${lateNote} Rested days are part of the rhythm, and your world is still growing.`;
  }
  const ended = periods.filter((p) => p.kind === segsKind && !p.current && !p.unsettled && !(p.grace && !p.done)).slice(-6);
  const done = ended.filter((p) => p.done).length;
  const lateN = ended.filter((p) => p.done && lateIn(p, lateSet)).length;
  const lateNote = lateN ? ` ${lateN} of those ${lateN === 1 ? 'was' : 'were'} logged late.` : '';
  const unit = segsKind === 'week' ? 'weeks' : `blocks of ${last.n} days`;
  const cur = last.current ? last : null;
  let now = '';
  if (cur && segsKind === 'week') {
    const left = cur.goal - cur.count;
    now = cur.done ? ' This week is complete.' : ` This week is ${cur.count} of ${cur.goal}, so ${left === 1 ? 'one more press finishes' : `${left} more presses finish`} it.`;
  } else if (cur) {
    now = cur.done ? ' This block is done.' : ' This block is open, and one press finishes it.';
  }
  if (!ended.length) return `Your first ${segsKind === 'week' ? 'week' : 'block'} is underway. Everything you press now counts.${now}`;
  return `You completed ${done} of your last ${ended.length === 1 ? (segsKind === 'week' ? 'week' : `block of ${last.n} days`) : `${ended.length} ${unit}`}.${lateNote} Rested ${segsKind === 'week' ? 'weeks' : 'blocks'} are part of the rhythm.${now}`;
}

const cellsInModel = (segments) => segments.flatMap((g) => (g.kind === 'day' ? g.rows.flatMap((r) => r.cells.filter((c) => !c.blank)) : []));

/**
 * The view model of the stats layer.
 * @param presses game days with a Press
 * @param now the clock, passed in
 * @param log the frequency log
 * @param opts { stageNames, type, latePresses } the world's own Stage names, the habit type ('avoid' or Do) and its late Presses
 */
export function buildStats(presses, now, log, opts = {}) {
  const names = opts.stageNames && opts.stageNames.length === STAGES.length ? opts.stageNames : GENERIC_NAMES;
  const today = gameDay(now);
  const dopts = { type: opts.type };
  const lateList = Array.isArray(opts.latePresses) ? opts.latePresses : [];
  const lateSet = new Set(lateList);
  const avoid = opts.type === 'avoid';
  const st = lateStatus(presses, lateList, now, log, opts.type);
  const s = derive(presses, now, log, dopts);
  const periods = periodHistory(presses, now, log, dopts);
  if (!periods.length) {
    return { empty: true, frequency: s.frequency, message: 'Your first press starts the story.', sub: `Your rhythm: ${frequencyLabel(s.frequency)}.` };
  }
  const cur = periods[periods.length - 1];
  const f = s.frequency;
  const pct = Math.round(s.completionRate * 100);
  const numbers = [
    { key: 'current', label: 'Current streak', value: s.steps, unit: stepWord(f, s.steps) },
    { key: 'longest', label: 'Longest streak', value: s.longestStreak, unit: stepWord(f, s.longestStreak) },
    { key: 'rate', label: 'Completion rate', value: pct, text: `${pct}%`, unit: f.kind === 'day' ? 'of days' : (f.kind === 'week' ? 'of weeks' : 'of blocks') },
  ];

  // History: segments of consecutive periods with the same kind, newest first, back at most HISTORY_WEEKS weeks.
  const cutoff = addDays(sundayOf(today), -7 * (HISTORY_WEEKS - 1));
  const shown = periods.filter((p) => p.end >= cutoff);
  const hist = history(presses, now, HISTORY_WEEKS * 7 + 7, log, dopts);
  const histMap = new Map(hist.map((h) => [h.day, h]));
  const dayMap = new Map();
  for (const p of shown) if (p.kind === 'day') dayMap.set(p.start, p);
  const groups = [];
  for (const p of shown) {
    const g = groups[groups.length - 1];
    if (g && g.kind === p.kind) g.items.push(p); else groups.push({ kind: p.kind, items: [p] });
  }
  const segments = groups.reverse().map((g) => {
    if (g.kind === 'day') {
      const segDays = g.items.map((p) => p.start).filter((d) => d >= cutoff);
      return { kind: 'day', heading: RHYTHM.day, rows: dayRows(segDays, histMap, dayMap, today, names, { set: lateSet, st, avoid }), partialSeen: g.items.some((p) => p.goal > 1) || segDays.some((d) => histMap.get(d) && histMap.get(d).partial) };
    }
    return { kind: g.kind, heading: RHYTHM[g.kind], rows: g.items.slice().reverse().map((p) => periodRow(p, today, names, lateSet)) };
  });

  const lateShown = presses.some((d) => lateSet.has(d) && d >= cutoff);
  const legend = [];
  const add = (cls, glyph, text) => { if (!legend.some((l) => l.cls === cls && l.text === text)) legend.push({ cls, glyph, text }); };
  for (const g of segments) {
    if (g.kind === 'day') {
      add('on', '✓', 'Pressed');
      if (lateShown) add('late', '↺', 'Logged late');
      if (g.partialSeen) add('part', '', 'Partly done');
      add('rest', '–', 'Rested');
      add('today', '', 'Today');
    } else if (g.kind === 'week') {
      add('on', '✓', 'Completed week');
      if (lateShown) add('late', '↺', 'Logged late');
      if (g.rows.some((r) => r.state === 'open')) add('open', '', 'Still open');
      add('rest', '–', 'Rested week');
      add('grace', '', 'Grace week');
      add('today', '', 'This week');
    } else {
      add('on', '✓', 'Done');
      if (lateShown) add('late', '↺', 'Logged late');
      if (g.rows.some((r) => r.state === 'open')) add('open', '', 'Still open');
      add('rest', '–', 'Rested block');
      add('today', '', 'This block');
    }
  }

  const histCells = hist.filter((h) => dayMap.has(h.day));
  // Late logging: attached to yesterday's cell in the calendar when that cell exists, else a "Yesterday" cell above History.
  const hasCell = cellsInModel(segments).some((c) => c.day === st.day);
  const attached = st.eligible && st.kind === 'day' && hasCell;
  const late = attached ? { quota: quotaLine(st.left) } : null;
  let quota = '';
  if (st.open && st.kind === 'day' && hasCell && (st.eligible || st.reason === 'quota' || (st.reason === 'done' && lateSet.has(st.day)))) quota = quotaLine(st.left);
  let yesterday = null;
  if (st.open && !attached && ['done', 'quota', null].includes(st.reason) && st.kind && !(st.kind === 'day' && hasCell)) {
    const word = st.kind === 'week' ? 'week' : (st.kind === 'days' ? 'block' : 'day');
    const pressed = presses.includes(st.day);
    yesterday = {
      day: st.day, label: fmtDay(st.day), eligible: st.eligible, kind: st.kind,
      text: st.eligible ? 'Open until 12:00. A late log keeps your streak going.' : (pressed ? 'Pressed.' : (st.reason === 'quota' ? quotaLine(0) : `Nothing to fix: this ${word} is already done.`)),
      quota: st.eligible || st.reason === 'quota' ? quotaLine(st.left) : '',
    };
  }
  return {
    empty: false,
    frequency: f,
    card: periodCard(cur, now, today),
    numbers,
    journey: journey(s, names),
    segments,
    legend,
    summary: summaryText(periods, cur.kind, histCells, today, lateSet),
    detailHint: attached ? 'Yesterday is still open. Tap it to log it, or tap any mark to see its story.' : 'Tap any mark to see its story.',
    late,
    quota,
    yesterday,
  };
}

// ---------------------------------------------------------------------------------------------
// HTML
// ---------------------------------------------------------------------------------------------

const GLYPH = { on: '✓', rest: '–', late: '↺' };

function dotsHtml(dots, kind) {
  const on = dots.filter((d) => d.state.startsWith('on'));
  // Weekly dots are weekdays ("Pressed: Monday, Tuesday"); a few-a-day card counts its presses instead.
  const label = kind === 'day' ? `${on.length} of ${dots.length} presses done` : (on.length ? `Pressed: ${on.map((d) => d.label.split(' ')[0]).join(', ')}` : 'No presses yet');
  return `<div class="st-dots" role="img" aria-label="${esc(label)}">${dots.map((d) => `<div><span aria-hidden="true">${d.letter}</span><i class="d ${d.state}" aria-hidden="true">${d.state.startsWith('on') ? GLYPH.on : ''}</i></div>`).join('')}</div>`;
}

function calendarHtml(rows) {
  const head = `<div class="st-dow" aria-hidden="true"><span></span>${DAY_LETTER.map((l) => `<span>${l}</span>`).join('')}</div>`;
  const body = rows.map((r) => `<div class="st-wk"><span class="st-mo" aria-hidden="true">${r.month}</span>${r.cells.map((c) => (c.blank
    ? '<span class="c blank" aria-hidden="true"></span>'
    : `<button type="button" class="c ${c.state}${c.today ? ' today' : ''}" data-key="${c.key}" data-detail="${esc(c.detail)}"${c.late ? ' data-late="1"' : ''} aria-label="${esc(c.label)}" aria-pressed="false">${c.n}${GLYPH[c.state] ? `<u aria-hidden="true">${GLYPH[c.state]}</u>` : ''}</button>`)).join('')}</div>`).join('');
  return `<div class="st-cal" tabindex="-1" role="group" aria-label="Calendar, newest week first">${head}${body}</div>`;
}

function rowsHtml(rows) {
  const body = rows.map((r) => {
    const icon = r.state === 'current' ? '<span class="sw today" aria-hidden="true"></span>' : `<span class="sw ${r.state}" aria-hidden="true">${GLYPH[r.state] || ''}</span>`;
    const dots = r.dots.map((d) => `<i class="${d.on ? 'on' : ''}${d.late ? ' late' : ''}${d.na ? ' na' : ''}"></i>`).join('');
    return `<button type="button" class="st-row ${r.state === 'current' ? 'cur' : ''}" data-key="${r.key}" data-detail="${esc(r.detail)}" aria-pressed="false" aria-label="${esc(`${r.label}, ${r.chip}`)}"><span class="st-rl"><b>${esc(r.label)}</b><span class="st-mini" aria-hidden="true">${dots}</span></span><span class="st-chip">${icon}<span>${esc(r.chip)}</span></span></button>`;
  }).join('');
  return `<div class="st-rows" role="group" aria-label="Newest first">${body}</div>`;
}

/** The inner markup of the stats face. */
export function renderStatsHtml(m) {
  const back = '<button type="button" class="st-back" data-back><span aria-hidden="true">&#8592;</span> Back to your world</button>';
  if (m.empty) {
    return `<div class="stats-body">${back}<h2 class="st-h">This period</h2><div class="st-card"><p class="st-big">${esc(m.message)}</p><p class="st-small">${esc(m.sub)}</p></div></div>`;
  }
  const c = m.card;
  const j = m.journey;
  const nums = m.numbers.map((n) => `<div class="st-card st-num"><span class="st-lab">${n.label}</span><b>${n.text || n.value}</b><span>${esc(n.unit)}</span></div>`).join('');
  const bar = `<div class="st-bar" role="progressbar" aria-label="Progress to the next stage" aria-valuemin="0" aria-valuemax="${j.max}" aria-valuenow="${j.now}"><i style="width:${j.pct}%"></i></div>`;
  const multi = m.segments.length > 1;
  const hist = m.segments.map((g) => `${multi ? `<p class="st-seg">${g.heading}</p>` : ''}${g.kind === 'day' ? calendarHtml(g.rows) : rowsHtml(g.rows)}`).join('');
  const legend = m.legend.map((l) => `<div><span class="sw ${l.cls}" aria-hidden="true">${esc(l.glyph)}</span>${esc(l.text)}</div>`).join('');
  const calendarOnly = m.segments.every((g) => g.kind === 'day');
  const sub = calendarOnly ? 'Sunday to Saturday, newest week first' : 'Newest first';
  const lateBtn = (q) => `<button type="button" class="st-late-go" data-late-go>Log yesterday</button><span class="st-small">${esc(q)}</span>`;
  const yd = m.yesterday
    ? `<h2 class="st-h">Yesterday</h2><div class="st-card st-yday"><p class="st-big">${esc(m.yesterday.label)}</p><p class="st-small">${esc(m.yesterday.text)}</p>${m.yesterday.eligible ? `<div class="st-late">${lateBtn(m.yesterday.quota)}</div>` : (m.yesterday.quota ? `<p class="st-small">${esc(m.yesterday.quota)}</p>` : '')}</div>`
    : '';
  const quotaP = m.quota ? `<p class="st-small st-quota">${esc(m.quota)}</p>` : '';
  const lateRow = m.late ? `<div class="st-late" data-late-row hidden>${lateBtn(m.late.quota)}</div>` : '';
  return `<div class="stats-body">${back}`
    + `<h2 class="st-h">This period</h2><div class="st-card"><p class="st-big">${esc(c.title)}${c.check ? ' <span aria-hidden="true">&#10003;</span>' : ''}</p>${c.dots ? dotsHtml(c.dots, c.kind) : ''}<p class="st-small">${esc(c.sub)}</p></div>`
    + `<h2 class="st-h">Key numbers</h2><div class="st-nums">${nums}</div>`
    + `<h2 class="st-h">World journey</h2><div class="st-card"><p class="st-big">${esc(j.title)}</p><p class="st-small">${esc(j.sub)}</p>${bar}<p class="st-small">${esc(j.foot)}</p></div>`
    + `${yd}<h2 class="st-h">History</h2><p class="st-small st-sub">${sub}</p>${quotaP}${hist}<p class="st-detail" data-detail-out role="status" aria-live="polite">${esc(m.detailHint)}</p>${lateRow}`
    + `<h2 class="st-h">What the marks mean</h2><div class="st-legend">${legend}</div>`
    + `<h2 class="st-h">Summary</h2><p class="st-sum">${esc(m.summary)}</p></div>`;
}

/** The whole layer as one string: the view model, rendered. */
export function statsHtml(presses, now, log, opts) {
  return renderStatsHtml(buildStats(presses, now, log, opts));
}
