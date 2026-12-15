import { ISODate, addDays, formatShort } from './dates';
import { DAY, atMinutes, endMinFromClock, formatDuration, formatTime } from './time';
import { Activity } from './types';

/**
 * One row on a day's screen. A single stored activity can show up on two days:
 * on its own date, and (if it runs past midnight) on the next date as a
 * "continued" row. There is only ever one record, so editing, deleting and
 * check-ins stay in sync.
 */
export interface DayItem {
  activity: Activity;
  /** Portion shown on this day, in minutes after this day's midnight. */
  fromMin: number;
  toMin: number;
  /** Runs past midnight into tomorrow. */
  continuesNextDay: boolean;
  /** Started yesterday and is still going at midnight. */
  continuedFromPrev: boolean;
}

/** Rows to show for `date`, given activities loaded for that date and the day before. */
export function toDayItems(date: ISODate, activities: Activity[]): DayItem[] {
  const prev = addDays(date, -1);
  const items: DayItem[] = [];
  for (const a of activities) {
    if (a.date === date) {
      items.push({
        activity: a,
        fromMin: a.startMin,
        toMin: Math.min(a.endMin, DAY),
        continuesNextDay: a.endMin > DAY,
        continuedFromPrev: false,
      });
    } else if (a.date === prev && a.endMin > DAY) {
      items.push({
        activity: a,
        fromMin: 0,
        toMin: a.endMin - DAY,
        continuesNextDay: false,
        continuedFromPrev: true,
      });
    }
  }
  return items.sort((x, y) => x.fromMin - y.fromMin || x.toMin - y.toMin || x.activity.id - y.activity.id);
}

/** True once the whole activity (including any part after midnight) is over. */
export function hasEnded(a: Activity, now: Date): boolean {
  return atMinutes(a.date, a.endMin).getTime() <= now.getTime();
}

/** Is `now` inside this row's portion of the day being viewed? */
export function isHappeningNow(item: DayItem, date: ISODate, now: Date): boolean {
  const t = now.getTime();
  return atMinutes(date, item.fromMin).getTime() <= t && t < atMinutes(date, item.toMin).getTime();
}

export function describeItem(item: DayItem): { timeLine: string; tag: string | null } {
  const a = item.activity;
  if (item.continuedFromPrev) {
    return {
      timeLine: `${formatTime(0)} – ${formatTime(a.endMin)} · ${formatDuration(0, item.toMin)}`,
      tag: 'Continued from yesterday',
    };
  }
  return {
    timeLine: `${formatTime(a.startMin)} – ${formatTime(a.endMin)} · ${formatDuration(a.startMin, a.endMin)}`,
    tag: item.continuesNextDay ? 'Ends tomorrow' : null,
  };
}

export interface TimesSummary {
  valid: boolean;
  /** Stored end time (may be > 1440 when the activity runs past midnight). */
  endMin: number;
  text: string;
  /** Shown when part of the activity lands on the next day. */
  spillNote: string | null;
}

/** What the editor tells the user about the chosen start and end clock times. */
export function summarizeTimes(date: ISODate, startMin: number, endClock: number): TimesSummary {
  if (endClock === startMin) {
    return { valid: false, endMin: startMin, text: "Start and end can't be the same time.", spillNote: null };
  }
  const endMin = endMinFromClock(startMin, endClock);
  const next = formatShort(addDays(date, 1));
  let text = `Duration: ${formatDuration(startMin, endMin)}`;
  if (endMin >= DAY) text += ` · ends ${next}`;
  const spillNote =
    endMin > DAY ? `The part after midnight (12:00 AM – ${formatTime(endMin)}) will also show on ${next}.` : null;
  return { valid: true, endMin, text, spillNote };
}
