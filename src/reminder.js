// A daily calendar reminder as an .ics file (RFC 5545). Pure: it builds a string. The app downloads it as a local file;
// nothing is stored, sent or scheduled by the app.

export const DEFAULT_TIME = { do: '20:00', avoid: '08:00' };

/** The default reminder time for a habit type. */
export const defaultReminderTime = (type) => (type === 'avoid' ? DEFAULT_TIME.avoid : DEFAULT_TIME.do);

/** "HH:MM" as { h, m }, or the default for an unreadable value. */
export function parseTime(value, type) {
  const m = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(String(value ?? '').trim());
  if (m && Number(m[1]) <= 23 && Number(m[2]) <= 59) return { h: Number(m[1]), m: Number(m[2]) };
  const [h, mm] = defaultReminderTime(type).split(':').map(Number);
  return { h, m: mm };
}

export const reminderFileName = (id) => `habit-worlds-${id}.ics`;

const pad = (n) => String(n).padStart(2, '0');
const enc = new TextEncoder();

/** Escapes a TEXT value (backslash, semicolon, comma, newline). */
export function escapeText(s) {
  return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

/** Folds a content line at 75 octets; a continuation starts with one space. Never splits a character. */
export function foldLine(line) {
  if (enc.encode(line).length <= 75) return [line];
  const out = [];
  let cur = '';
  let size = 0;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    const limit = out.length === 0 ? 75 : 74; // the leading space of a continuation takes one octet
    if (size + n > limit) { out.push(out.length ? ` ${cur}` : cur); cur = ''; size = 0; }
    cur += ch;
    size += n;
  }
  if (cur) out.push(out.length ? ` ${cur}` : cur);
  return out;
}

const utcStamp = (t) => {
  const d = new Date(t);
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
};

/**
 * The .ics text: one daily event in floating local time, a VALARM at the start, the app URL and a stable UID
 * (so adding it again updates the same event).
 * @param opts { id, name, time: 'HH:MM', type, now, url }
 */
export function buildIcs({ id, name, time, type, now, url }) {
  const t = parseTime(time, type);
  const at = new Date(now instanceof Date ? now.getTime() : Number(now));
  const start = `${at.getFullYear()}${pad(at.getMonth() + 1)}${pad(at.getDate())}T${pad(t.h)}${pad(t.m)}00`;
  const avoid = type === 'avoid';
  const title = avoid ? `Check in: ${name}` : name;
  const note = avoid ? `A gentle moment to check in on ${name}. Open Habit Worlds.` : `A gentle moment for ${name}. Open Habit Worlds.`;
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Habit Worlds//Reminder//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:habit-worlds-${id}@habit-worlds`,
    `DTSTAMP:${utcStamp(at.getTime())}`,
    `SEQUENCE:${Math.floor(at.getTime() / 60000)}`,
    `DTSTART:${start}`,
    'DURATION:PT15M',
    'RRULE:FREQ=DAILY',
    `SUMMARY:${escapeText(title)}`,
    `DESCRIPTION:${escapeText(note)}`,
  ];
  if (url) lines.push(`URL:${url}`);
  lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escapeText(title)}`, 'TRIGGER:PT0S', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR');
  return `${lines.flatMap(foldLine).join('\r\n')}\r\n`;
}
