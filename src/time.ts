import { ISODate, fromISO } from './dates';

/** Times of day are stored as minutes after midnight (0-1439). */
export const MAX_MIN = 1439;

export function formatTime(min: number): string {
  const m = ((min % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  const mm = m % 60;
  const h12 = h % 12 || 12;
  return `${h12}:${String(mm).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

export function formatRange(startMin: number, endMin: number): string {
  return `${formatTime(startMin)} – ${formatTime(endMin)}`;
}

export function formatDuration(startMin: number, endMin: number): string {
  const d = Math.max(0, endMin - startMin);
  const h = Math.floor(d / 60);
  const m = d % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h} h`;
  return `${h} h ${m} min`;
}

/** The Date for `min` minutes after local midnight on `date`. */
export function atMinutes(date: ISODate, min: number): Date {
  const d = fromISO(date);
  d.setHours(0, min, 0, 0);
  return d;
}

export function nowMinutes(now: Date): number {
  return now.getHours() * 60 + now.getMinutes();
}

// ---------------------------------------------------------------------------
// Typed / 1-minute time entry
// ---------------------------------------------------------------------------

export const DAY = 1440;

export function wrapMinutes(v: number): number {
  return ((v % DAY) + DAY) % DAY;
}

/** Move a time of day by `delta` minutes, wrapping around midnight. */
export function shiftMinutes(value: number, delta: number): number {
  return wrapMinutes(value + delta);
}

export const padMinute = (m: number) => String(m).padStart(2, '0');

function parseDigits(text: string): number | null {
  const t = text.trim();
  return /^\d{1,2}$/.test(t) ? Number(t) : null;
}

/** "1".."12" (also "07") -> number, anything else -> null. */
export function parseHour12(text: string): number | null {
  const n = parseDigits(text);
  return n !== null && n >= 1 && n <= 12 ? n : null;
}

/** "0".."59" (also "05") -> number, anything else -> null. */
export function parseMinute(text: string): number | null {
  const n = parseDigits(text);
  return n !== null && n <= 59 ? n : null;
}

/** 12-hour clock + AM/PM -> minutes after midnight. 12 AM is 0, 12 PM is 720. */
export function composeMinutes(hour12: number, minute: number, pm: boolean): number {
  return ((hour12 % 12) + (pm ? 12 : 0)) * 60 + minute;
}

/** The new time if the typed hour is valid (keeps minutes and AM/PM), otherwise null. */
export function typedHour(text: string, current: number): number | null {
  const n = parseHour12(text);
  if (n === null) return null;
  return composeMinutes(n, current % 60, current >= 720);
}

/** The new time if the typed minute is valid (keeps the hour), otherwise null. */
export function typedMinute(text: string, current: number): number | null {
  const n = parseMinute(text);
  if (n === null) return null;
  return Math.floor(current / 60) * 60 + n;
}

/**
 * Keeps what the user is typing ("7", "07") while it still means the current
 * value, and replaces it when the value changed some other way (+/- buttons).
 */
export function syncHourText(text: string, hour12: number): string {
  return parseHour12(text) === hour12 ? text : String(hour12);
}
export function syncMinuteText(text: string, minute: number): string {
  return parseMinute(text) === minute ? text : padMinute(minute);
}

// ---------------------------------------------------------------------------
// Activities that cross midnight
//
// startMin is minutes after midnight on the activity's date (0-1439).
// endMin is measured from that same midnight, so 11 PM -> 4 AM is
// startMin 1380, endMin 1680. endMin is always > startMin and < startMin + 1440.
// ---------------------------------------------------------------------------

/** The end time the user picks is just a clock time; if it is not later than the start it means the next day. */
export function endMinFromClock(startMin: number, endClock: number): number {
  return endClock > startMin ? endClock : endClock + DAY;
}

/** Clock time (0-1439) of a stored endMin. */
export function endClockOf(endMin: number): number {
  return endMin % DAY;
}

/** Minutes from start to the next occurrence of endClock. 0 means start and end are the same time (not allowed). */
export function clockDuration(startMin: number, endClock: number): number {
  return wrapMinutes(endClock - startMin);
}
