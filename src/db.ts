import * as SQLite from 'expo-sqlite';
import { ISODate, addDays } from './dates';
import { Activity, ActivityDraft, CheckinMode, DEFAULT_SETTINGS, Outcome, Settings, ThemeMode } from './types';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

export function getDb() {
  if (!dbPromise) dbPromise = init();
  return dbPromise;
}

async function init() {
  const db = await SQLite.openDatabaseAsync('dayplanner.db');
  await db.execAsync(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS activities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      title TEXT NOT NULL,
      icon TEXT NOT NULL,
      start_min INTEGER NOT NULL,
      end_min INTEGER NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      remind INTEGER NOT NULL DEFAULT 0,
      alarm INTEGER NOT NULL DEFAULT 0,
      outcome TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_activities_date ON activities(date);

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);
  return db;
}

interface Row {
  id: number;
  date: string;
  title: string;
  icon: string;
  start_min: number;
  end_min: number;
  notes: string;
  remind: number;
  alarm: number;
  outcome: string | null;
}

const COLS = 'id, date, title, icon, start_min, end_min, notes, remind, alarm, outcome';

function toActivity(r: Row): Activity {
  return {
    id: r.id,
    date: r.date,
    title: r.title,
    icon: r.icon,
    startMin: r.start_min,
    endMin: r.end_min,
    notes: r.notes,
    remind: r.remind === 1,
    alarm: r.alarm === 1,
    outcome: r.outcome === 'on_time' || r.outcome === 'late' || r.outcome === 'skipped' ? r.outcome : null,
  };
}

/**
 * Activities that start on `date`, plus activities from the day before that run
 * past midnight (end_min > 1440), so the after-midnight part shows up today too.
 */
export const LOAD_DAY_SQL = `SELECT ${COLS} FROM activities
   WHERE date = ? OR (date = ? AND end_min > 1440)
   ORDER BY start_min, end_min, id`;

export async function loadDay(date: ISODate): Promise<Activity[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<Row>(LOAD_DAY_SQL, [date, addDays(date, -1)]);
  return rows.map(toActivity);
}

/** Everything from `date` onward; used to plan upcoming notifications. */
export async function loadFrom(date: ISODate): Promise<Activity[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<Row>(
    `SELECT ${COLS} FROM activities WHERE date >= ? ORDER BY date, start_min, id`,
    [date],
  );
  return rows.map(toActivity);
}

/** Dates in [from, to] that have at least one activity (for calendar dots). */
export async function datesWithActivities(from: ISODate, to: ISODate): Promise<ISODate[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ date: string }>(
    'SELECT DISTINCT date FROM activities WHERE date >= ? AND date <= ?',
    [from, to],
  );
  // Overnight activities also mark the following day.
  const spill = await db.getAllAsync<{ date: string }>(
    'SELECT DISTINCT date FROM activities WHERE end_min > 1440 AND date >= ? AND date <= ?',
    [addDays(from, -1), addDays(to, -1)],
  );
  return Array.from(new Set([...rows.map((r) => r.date), ...spill.map((r) => addDays(r.date, 1))]));
}

export async function saveActivity(d: ActivityDraft): Promise<number> {
  const db = await getDb();
  const vals = [d.date, d.title, d.icon, d.startMin, d.endMin, d.notes, d.remind ? 1 : 0, d.alarm ? 1 : 0];
  if (d.id !== undefined) {
    await db.runAsync(
      `UPDATE activities
         SET date = ?, title = ?, icon = ?, start_min = ?, end_min = ?, notes = ?, remind = ?, alarm = ?
       WHERE id = ?`,
      [...vals, d.id],
    );
    return d.id;
  }
  const res = await db.runAsync(
    `INSERT INTO activities (date, title, icon, start_min, end_min, notes, remind, alarm)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    vals,
  );
  return res.lastInsertRowId;
}

export async function deleteActivity(id: number) {
  const db = await getDb();
  await db.runAsync('DELETE FROM activities WHERE id = ?', [id]);
}

export async function setRemind(id: number, remind: boolean) {
  const db = await getDb();
  // Turning reminders off also turns alarm style off.
  await db.runAsync('UPDATE activities SET remind = ?, alarm = CASE WHEN ? = 1 THEN alarm ELSE 0 END WHERE id = ?', [
    remind ? 1 : 0,
    remind ? 1 : 0,
    id,
  ]);
}

export async function setOutcome(id: number, outcome: Outcome | null) {
  const db = await getDb();
  await db.runAsync('UPDATE activities SET outcome = ? WHERE id = ?', [outcome, id]);
}

export async function setOutcomes(ids: number[], outcome: Outcome) {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    for (const id of ids) {
      await db.runAsync('UPDATE activities SET outcome = ? WHERE id = ?', [outcome, id]);
    }
  });
}

export async function getSettings(): Promise<Settings> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ key: string; value: string }>('SELECT key, value FROM settings');
  const map: Record<string, string> = {};
  for (const r of rows) map[r.key] = r.value;

  const mode = map.checkinMode;
  const checkinMode: CheckinMode =
    mode === 'evening' || mode === 'each' || mode === 'off' ? mode : DEFAULT_SETTINGS.checkinMode;
  const review = Number(map.reviewMin);
  const reviewMin = Number.isFinite(review) && review >= 0 && review < 1440 ? review : DEFAULT_SETTINGS.reviewMin;
  const theme: ThemeMode =
    map.theme === 'light' || map.theme === 'dark' || map.theme === 'system' ? map.theme : DEFAULT_SETTINGS.theme;
  return { checkinMode, reviewMin, theme };
}

export async function saveSettings(s: Settings) {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', ['checkinMode', s.checkinMode]);
    await db.runAsync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', ['reviewMin', String(s.reviewMin)]);
    await db.runAsync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', ['theme', s.theme]);
  });
}
