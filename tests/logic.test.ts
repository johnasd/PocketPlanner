import { addDays, monthGrid, toISO } from '../src/dates';
import { buildPlan } from '../src/plan';
import { atMinutes, formatDuration, formatRange, formatTime } from '../src/time';
import { Activity, DEFAULT_SETTINGS, Settings } from '../src/types';

function eq(actual: unknown, expected: unknown, label: string) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(`FAIL ${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
  console.log(`ok   ${label}`);
}

// ---- time formatting
eq(formatTime(0), '12:00 AM', 'midnight');
eq(formatTime(12 * 60), '12:00 PM', 'noon');
eq(formatTime(13 * 60 + 5), '1:05 PM', '1:05 PM');
eq(formatRange(12 * 60, 13 * 60), '12:00 PM – 1:00 PM', 'lunch range');
eq(formatDuration(720, 780), '1 h', '1 hour');
eq(formatDuration(720, 750), '30 min', '30 minutes');
eq(formatDuration(720, 825), '1 h 45 min', '1h45');

// ---- calendar grid
{
  const grid = monthGrid(2026, 11); // December 2026 starts on a Tuesday
  eq(grid.length % 7, 0, 'grid is whole weeks');
  eq(grid.indexOf('2026-12-01'), 2, 'Dec 1 2026 is a Tuesday');
  eq(grid.filter(Boolean).length, 31, 'December has 31 days');
  const feb = monthGrid(2028, 1);
  eq(feb.filter(Boolean).length, 29, 'Feb 2028 (leap year) has 29 days');
}

// ---- notification plan
const now = new Date(2026, 11, 13, 10, 0, 0); // Sun 13 Dec 2026, 10:00
const today = toISO(now);
let nextId = 1;
const act = (over: Partial<Activity>): Activity => ({
  id: nextId++,
  date: today,
  title: 'Lunch',
  icon: '🍽️',
  startMin: 12 * 60,
  endMin: 13 * 60,
  notes: '',
  remind: true,
  alarm: false,
  outcome: null,
  ...over,
});
const evening: Settings = { ...DEFAULT_SETTINGS, checkinMode: 'evening' };
const each: Settings = { ...DEFAULT_SETTINGS, checkinMode: 'each' };
const off: Settings = { ...DEFAULT_SETTINGS, checkinMode: 'off' };

{
  const lunch = act({});
  const plan = buildPlan([lunch], off, now);
  eq(plan.length, 1, 'remind on: one start notification');
  eq(plan[0].when.getTime(), atMinutes(today, 720).getTime(), 'fires at 12:00');
}
{
  const plan = buildPlan([act({ remind: false })], off, now);
  eq(plan.length, 0, 'remind off: nothing scheduled');
}
{
  const plan = buildPlan([act({ startMin: 9 * 60, endMin: 9 * 60 + 30 })], off, now);
  eq(plan.length, 0, 'activities already started are not scheduled');
}
{
  const wake = act({ title: 'Wake up', date: addDays(today, 1), startMin: 7 * 60, endMin: 7 * 60 + 15, alarm: true });
  const plan = buildPlan([wake], off, now);
  eq(plan.length, 5, 'alarm style: 1 ring + 4 repeats');
  eq(plan[1].when.getTime() - plan[0].when.getTime(), 60_000, 'repeats are one minute apart');
  eq(new Set(plan.map((p) => p.id)).size, 5, 'alarm notification ids are unique');
}
{
  const plan = buildPlan([act({})], each, now);
  eq(plan.map((p) => p.kind), ['start', 'end'], 'each mode: start + end notification');
  eq(plan[1].when.getTime(), atMinutes(today, 780).getTime(), 'end notification at 1:00 PM');
}
{
  const answered = act({ outcome: 'on_time' });
  eq(buildPlan([answered], each, now).filter((p) => p.kind === 'end').length, 0, 'no end prompt once answered');
}
{
  const plan = buildPlan([act({}), act({ title: 'Meeting', startMin: 15 * 60, endMin: 16 * 60 })], evening, now);
  const review = plan.filter((p) => p.kind === 'review');
  eq(review.length, 1, 'evening mode: one review per day, not per activity');
  eq(review[0].when.getTime(), atMinutes(today, 21 * 60).getTime(), 'review at 9:00 PM');
}
{
  eq(buildPlan([act({})], off, now).some((p) => p.kind === 'review' || p.kind === 'end'), false, 'off mode: never asks');
}
{
  const far = act({ date: addDays(today, 30) });
  eq(buildPlan([far], evening, now).length, 0, 'outside the 7-day window is skipped');
}
{
  const many = Array.from({ length: 100 }, (_, i) => act({ date: addDays(today, 1 + (i % 5)), startMin: 8 * 60 + i }));
  const plan = buildPlan(many, off, now);
  eq(plan.length, 60, 'plan is capped to stay under the iOS limit');
  const times = plan.map((p) => p.when.getTime());
  eq(times, [...times].sort((a, b) => a - b), 'plan is in time order (soonest kept)');
}

console.log('All tests passed');
