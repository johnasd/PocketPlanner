import { ISODate, addDays, toISO } from './dates';
import { atMinutes, formatRange } from './time';
import { Activity, Settings } from './types';

export type PlanKind = 'start' | 'alarm' | 'end' | 'review';

export interface PlannedNotification {
  /** Stable identifier so we can cancel individual notifications later. */
  id: string;
  when: Date;
  kind: PlanKind;
  title: string;
  body: string;
  data: { kind: PlanKind; date: ISODate; activityId?: number };
}

export const ALARM_REPEATS = 4; // extra rings after the first, one minute apart
export const alarmFollowUpId = (activityId: number, k: number) => `alarm-${activityId}-${k}`;

/**
 * Pure function: given the saved activities and settings, decide exactly which
 * notifications should exist. Kept separate from the Expo scheduling code so
 * it can be tested without a phone.
 *
 * iOS allows about 64 pending local notifications, so we only plan a rolling
 * window (default 7 days) and cap the total. The app re-plans every time it is
 * opened or the data changes.
 */
export function buildPlan(
  activities: Activity[],
  settings: Settings,
  now: Date,
  windowDays = 7,
  max = 60,
): PlannedNotification[] {
  const firstDay = toISO(now);
  const lastDay = addDays(firstDay, windowDays - 1);
  const out: PlannedNotification[] = [];

  for (const a of activities) {
    // Look one day back: an activity that started yesterday can still end today.
    if (a.date < addDays(firstDay, -1) || a.date > lastDay) continue;
    const label = `${a.icon} ${a.title}`;

    if (a.remind) {
      const start = atMinutes(a.date, a.startMin);
      if (a.alarm) {
        out.push({
          id: alarmFollowUpId(a.id, 0),
          when: start,
          kind: 'alarm',
          title: label,
          body: `Alarm · ${formatRange(a.startMin, a.endMin)}`,
          data: { kind: 'alarm', date: a.date, activityId: a.id },
        });
        for (let k = 1; k <= ALARM_REPEATS; k++) {
          out.push({
            id: alarmFollowUpId(a.id, k),
            when: new Date(start.getTime() + k * 60_000),
            kind: 'alarm',
            title: label,
            body: `Alarm (${k + 1}/${ALARM_REPEATS + 1}) · tap to stop`,
            data: { kind: 'alarm', date: a.date, activityId: a.id },
          });
        }
      } else {
        out.push({
          id: `start-${a.id}`,
          when: start,
          kind: 'start',
          title: label,
          body: `Starting now · ${formatRange(a.startMin, a.endMin)}`,
          data: { kind: 'start', date: a.date, activityId: a.id },
        });
      }
    }

    if (settings.checkinMode === 'each' && a.outcome === null) {
      out.push({
        id: `end-${a.id}`,
        when: atMinutes(a.date, a.endMin),
        kind: 'end',
        title: `How did "${a.title}" go?`,
        body: 'Tap a button below, no need to open the app.',
        data: { kind: 'end', date: a.date, activityId: a.id },
      });
    }
  }

  if (settings.checkinMode === 'evening') {
    const unreviewedPerDay = new Map<ISODate, number>();
    for (const a of activities) {
      if (a.date < firstDay || a.date > lastDay || a.outcome !== null) continue;
      unreviewedPerDay.set(a.date, (unreviewedPerDay.get(a.date) ?? 0) + 1);
    }
    for (const [date, n] of unreviewedPerDay) {
      out.push({
        id: `review-${date}`,
        when: atMinutes(date, settings.reviewMin),
        kind: 'review',
        title: '📝 Review your day',
        body: `${n} ${n === 1 ? 'activity' : 'activities'} to check off. Takes under a minute.`,
        data: { kind: 'review', date },
      });
    }
  }

  return out
    .filter((p) => p.when.getTime() > now.getTime())
    .sort((a, b) => a.when.getTime() - b.when.getTime())
    .slice(0, max);
}
