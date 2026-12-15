import { ISODate } from './dates';

/** How the day went for one activity. null = not reviewed yet. */
export type Outcome = 'on_time' | 'late' | 'skipped';

export interface Activity {
  id: number;
  date: ISODate;
  title: string;
  icon: string;
  /** Minutes after midnight on `date` (0-1439). */
  startMin: number;
  /**
   * Minutes after midnight on `date`, so it can be above 1440 when the activity
   * runs past midnight (11 PM to 4 AM is 1380 to 1680).
   */
  endMin: number;
  notes: string;
  /** Notify me when it starts. */
  remind: boolean;
  /** Alarm style: louder channel and repeats a few times. Only used when remind is on. */
  alarm: boolean;
  outcome: Outcome | null;
}

export type ActivityDraft = Omit<Activity, 'id' | 'outcome'> & { id?: number };

/**
 * evening: one gentle "review your day" nudge (default, least annoying)
 * each:    a notification at the end of every activity with quick-answer buttons
 * off:     never ask; review manually in the app
 */
export type CheckinMode = 'evening' | 'each' | 'off';

export type ThemeMode = 'light' | 'dark' | 'system';

export interface Settings {
  checkinMode: CheckinMode;
  reviewMin: number;
  theme: ThemeMode;
}

export const DEFAULT_SETTINGS: Settings = { checkinMode: 'evening', reviewMin: 21 * 60, theme: 'dark' };
