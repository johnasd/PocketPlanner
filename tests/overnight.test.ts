import { describeItem, hasEnded, isHappeningNow, summarizeTimes, toDayItems } from '../src/dayItems';
import { buildPlan } from '../src/plan';
import {
  DAY,
  atMinutes,
  clockDuration,
  composeMinutes,
  endClockOf,
  endMinFromClock,
  formatDuration,
  formatTime,
  padMinute,
  parseHour12,
  parseMinute,
  shiftMinutes,
  syncHourText,
  syncMinuteText,
  typedHour,
  typedMinute,
} from '../src/time';
import { Activity, DEFAULT_SETTINGS, Settings } from '../src/types';

let passed = 0;
function eq(actual: unknown, expected: unknown, label: string) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(`FAIL ${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
  passed++;
  console.log(`ok   ${label}`);
}
const truthy = (v: unknown, label: string) => eq(Boolean(v), true, label);

const H = (h: number, m = 0) => h * 60 + m;

// =====================================================================
// 1. Typing a time
// =====================================================================
console.log('\n-- typing hour and minute');

eq(['1', '9', '12', '07', ' 9 '].map(parseHour12), [1, 9, 12, 7, 9], 'valid hours are accepted');
eq(['', '0', '13', '99', 'ab', '1a', '-1', '1.5'].map(parseHour12), [null, null, null, null, null, null, null, null], 'invalid hours are rejected');
eq(['0', '5', '05', '30', '59'].map(parseMinute), [0, 5, 5, 30, 59], 'valid minutes are accepted');
eq(['', '60', '75', '-1', '1.5', 'x'].map(parseMinute), [null, null, null, null, null, null], 'invalid minutes are rejected');

eq(composeMinutes(12, 0, false), 0, '12:00 AM is minute 0');
eq(composeMinutes(12, 0, true), 720, '12:00 PM is minute 720');
eq(composeMinutes(11, 7, true), H(23, 7), '11:07 PM');
eq(composeMinutes(1, 5, false), 65, '1:05 AM');

// typing the hour keeps the minutes and AM/PM; typing the minute keeps the hour
eq(typedHour('11', H(7, 30)), H(11, 30), 'typed hour keeps minutes and AM');
eq(typedHour('9', H(19, 30)), H(21, 30), 'typed hour keeps PM');
eq(typedHour('12', H(0, 15)), 15, 'typing 12 in the AM gives midnight hour');
eq(typedHour('13', H(7, 30)), null, 'typing 13 changes nothing');
eq(typedMinute('5', H(7, 30)), H(7, 5), 'typed minute keeps the hour');
eq(typedMinute('47', H(23, 0)), H(23, 47), 'typed minute 47');
eq(typedMinute('60', H(7, 30)), null, 'typing minute 60 changes nothing');

// text boxes: keep what the user typed while it still means the same, otherwise follow the value
eq(syncHourText('1', 1), '1', 'hour box keeps "1" while the hour is 1');
eq(syncHourText('05', 5), '05', 'hour box keeps "05" for hour 5');
eq(syncHourText('1', 2), '2', 'hour box follows a + tap');
eq(syncHourText('13', 5), '5', 'hour box recovers from an invalid entry');
eq(syncMinuteText('0', 0), '0', 'minute box keeps "0" while typing "05"');
eq(syncMinuteText('05', 6), '06', 'minute box follows a + tap and pads');
eq(syncMinuteText('75', 7), '07', 'minute box recovers from an invalid entry');
eq(syncMinuteText('', 0), '00', 'empty minute box recovers');
eq(padMinute(3), '03', 'minutes are padded');

// simulate typing "11" into the hour box, one key at a time, starting from 7:30 AM
{
  let value = H(7, 30);
  let text = '7';
  for (const typed of ['1', '11']) {
    text = typed;
    const next = typedHour(text, value);
    if (next !== null) value = next;
    text = syncHourText(text, (Math.floor(value / 60) % 12) || 12);
  }
  eq([value, text], [H(11, 30), '11'], 'typing "1" then "11" ends at 11:30 AM');
}
// simulate typing "05" into the minute box starting from 7:30
{
  let value = H(7, 30);
  let text = '30';
  for (const typed of ['0', '05']) {
    text = typed;
    const next = typedMinute(text, value);
    if (next !== null) value = next;
    text = syncMinuteText(text, value % 60);
  }
  eq([value, text], [H(7, 5), '05'], 'typing "0" then "05" ends at 7:05');
}

// =====================================================================
// 2. One-minute steps
// =====================================================================
console.log('\n-- one-minute steps');

eq(shiftMinutes(H(7, 1), 1), H(7, 2), '+1 minute is exactly one minute (not 5)');
eq(shiftMinutes(H(7, 2), -1), H(7, 1), '-1 minute is exactly one minute');
eq(shiftMinutes(H(7, 59), 1), H(8, 0), '+1 minute at :59 rolls to the next hour');
eq(shiftMinutes(H(8, 0), -1), H(7, 59), '-1 minute at :00 rolls to the previous hour');
eq(shiftMinutes(H(12, 30), 60), H(13, 30), '+1 hour keeps the minutes');
eq(shiftMinutes(H(23, 59), 1), 0, 'wraps from 11:59 PM to 12:00 AM');
eq(shiftMinutes(0, -1), H(23, 59), 'wraps from 12:00 AM back to 11:59 PM');
eq(shiftMinutes(H(23, 30), 60), H(0, 30), '+1 hour wraps past midnight');
eq(shiftMinutes(H(9, 15), 720), H(21, 15), 'AM/PM toggle moves by 12 hours');
eq(shiftMinutes(H(21, 15), 720), H(9, 15), 'AM/PM toggle works back');

// =====================================================================
// 3. Start/end clock times -> stored end (overnight rule)
// =====================================================================
console.log('\n-- end time rules');

eq(endMinFromClock(H(9), H(10)), H(10), 'normal day activity keeps its end');
eq(endMinFromClock(H(23), H(4)), H(28), '11 PM to 4 AM ends the next day');
eq(endMinFromClock(H(23), 0), DAY, '11 PM to 12 AM ends exactly at midnight');
eq(endMinFromClock(0, H(5)), H(5), 'midnight start to 5 AM stays in the same day');
eq(endMinFromClock(H(22, 30), H(6, 30)), H(30, 30), 'sleep 10:30 PM to 6:30 AM');
eq(endClockOf(H(28)), H(4), 'stored 28:00 shows as 4:00 AM');
eq(endClockOf(DAY), 0, 'stored 24:00 shows as 12:00 AM');
eq(endClockOf(H(10)), H(10), 'same-day end shows unchanged');
eq(clockDuration(H(23), H(4)), 300, 'duration across midnight is 5 h');
eq(clockDuration(H(9), H(9)), 0, 'same start and end is zero (not allowed)');
eq(clockDuration(0, H(23, 59)), DAY - 1, 'longest duration is 23 h 59 min');
eq(formatDuration(H(23), H(28)), '5 h', 'overnight duration text');
eq(formatTime(H(28)), '4:00 AM', 'stored 28:00 prints as 4:00 AM');

{
  const same = summarizeTimes('2026-12-15', H(9), H(9));
  eq(same.valid, false, 'start equals end is invalid');
  const day = summarizeTimes('2026-12-15', H(12), H(13));
  eq([day.valid, day.endMin, day.spillNote], [true, H(13), null], 'same-day summary has no overnight note');
  truthy(day.text.startsWith('Duration: 1 h'), 'same-day summary shows the duration');
  const night = summarizeTimes('2026-12-15', H(23), H(4));
  eq([night.valid, night.endMin], [true, H(28)], 'overnight summary stores end past midnight');
  truthy(night.text.includes('5 h') && night.text.includes('ends'), 'overnight summary says it ends the next day');
  truthy(night.spillNote && night.spillNote.includes('4:00 AM'), 'overnight note names the after-midnight part');
  const midnight = summarizeTimes('2026-12-15', H(23), 0);
  eq([midnight.valid, midnight.endMin, midnight.spillNote], [true, DAY, null], '11 PM to 12 AM has nothing to spill');
}

// =====================================================================
// 4. Showing an overnight activity on both days
// =====================================================================
console.log('\n-- same activity on both days');

let nextId = 1;
const act = (over: Partial<Activity>): Activity => ({
  id: nextId++,
  date: '2026-12-15',
  title: 'Night out',
  icon: '🎉',
  startMin: H(23),
  endMin: H(28),
  notes: '',
  remind: true,
  alarm: false,
  outcome: null,
  ...over,
});

const party = act({});
{
  const d15 = toDayItems('2026-12-15', [party]);
  eq(d15.length, 1, 'shows on its own day');
  eq([d15[0].fromMin, d15[0].toMin, d15[0].continuesNextDay, d15[0].continuedFromPrev], [H(23), DAY, true, false], 'first day shows 11 PM to midnight');

  const d16 = toDayItems('2026-12-16', [party]);
  eq(d16.length, 1, 'also shows on the next day');
  eq([d16[0].fromMin, d16[0].toMin, d16[0].continuesNextDay, d16[0].continuedFromPrev], [0, H(4), false, true], 'next day shows 12 AM to 4 AM');
  eq(d16[0].activity.id, d15[0].activity.id, 'both days point at the same activity (one record)');

  eq(toDayItems('2026-12-17', [party]).length, 0, 'not shown two days later');
  eq(toDayItems('2026-12-14', [party]).length, 0, 'not shown the day before');
}
{
  const exact = act({ startMin: H(23), endMin: DAY });
  eq(toDayItems('2026-12-16', [exact]).length, 0, 'ending exactly at midnight leaves nothing on the next day');
  eq(toDayItems('2026-12-15', [exact])[0].continuesNextDay, false, 'ending at midnight is not "continues"');
}
{
  const wake = act({ date: '2026-12-16', title: 'Wake up', icon: '🌅', startMin: H(7), endMin: H(7, 15) });
  const lunch = act({ date: '2026-12-16', title: 'Lunch', startMin: H(12), endMin: H(13) });
  const items = toDayItems('2026-12-16', [lunch, wake, party]);
  eq(items.map((i) => i.activity.title), ['Night out', 'Wake up', 'Lunch'], 'after-midnight part is listed first, then the day in order');
  eq(toDayItems('2026-12-15', [lunch, wake, party]).map((i) => i.activity.title), ['Night out'], 'activities from other days are ignored');
}
{
  const start = describeItem(toDayItems('2026-12-15', [party])[0]);
  eq(start.tag, 'Ends tomorrow', 'first day is tagged "Ends tomorrow"');
  truthy(start.timeLine.includes('11:00 PM') && start.timeLine.includes('4:00 AM') && start.timeLine.includes('5 h'), 'first day shows the full time range');
  const cont = describeItem(toDayItems('2026-12-16', [party])[0]);
  eq(cont.tag, 'Continued from yesterday', 'next day is tagged "Continued from yesterday"');
  truthy(cont.timeLine.startsWith('12:00 AM – 4:00 AM'), 'next day shows 12 AM to 4 AM');
  eq(describeItem(toDayItems('2026-12-16', [act({ date: '2026-12-16', startMin: H(9), endMin: H(10) })])[0]).tag, null, 'normal activity has no tag');
}

// =====================================================================
// 5. "Is it over?" and "is it happening now?"
// =====================================================================
console.log('\n-- ended / now');

const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m, 0);
eq(hasEnded(party, at(15, 23, 30)), false, 'not ended at 11:30 PM');
eq(hasEnded(party, at(16, 2)), false, 'not ended at 2 AM the next day');
eq(hasEnded(party, at(16, 3, 59)), false, 'not ended at 3:59 AM');
eq(hasEnded(party, at(16, 4)), true, 'ended at exactly 4:00 AM');
eq(hasEnded(party, at(16, 4, 1)), true, 'ended after 4 AM');
eq(hasEnded(act({ startMin: H(12), endMin: H(13) }), at(15, 13)), true, 'a normal activity still ends on time');

{
  const first = toDayItems('2026-12-15', [party])[0];
  const second = toDayItems('2026-12-16', [party])[0];
  eq(isHappeningNow(first, '2026-12-15', at(15, 22, 59)), false, 'first day: not yet at 10:59 PM');
  eq(isHappeningNow(first, '2026-12-15', at(15, 23)), true, 'first day: starts at 11 PM');
  eq(isHappeningNow(first, '2026-12-15', at(15, 23, 59)), true, 'first day: still going at 11:59 PM');
  eq(isHappeningNow(first, '2026-12-15', at(16, 0)), false, 'first day: its part ends at midnight');
  eq(isHappeningNow(second, '2026-12-16', at(16, 0)), true, 'next day: starts at midnight');
  eq(isHappeningNow(second, '2026-12-16', at(16, 2)), true, 'next day: going at 2 AM');
  eq(isHappeningNow(second, '2026-12-16', at(16, 4)), false, 'next day: over at 4 AM');
  eq(isHappeningNow(second, '2026-12-16', at(16, 23, 30)), false, 'next day: not "now" again that night');
}

// =====================================================================
// 6. Reminders for overnight activities
// =====================================================================
console.log('\n-- reminders');

const evening: Settings = { ...DEFAULT_SETTINGS, checkinMode: 'evening' };
const each: Settings = { ...DEFAULT_SETTINGS, checkinMode: 'each' };
const off: Settings = { ...DEFAULT_SETTINGS, checkinMode: 'off' };

{
  const plan = buildPlan([party], each, at(14, 20));
  eq(plan.map((p) => p.kind), ['start', 'end'], 'planned ahead: start + end notification');
  eq(plan[0].when.getTime(), atMinutes('2026-12-15', H(23)).getTime(), 'start reminder at 11 PM on the first day');
  eq(plan[1].when.getTime(), at(16, 4).getTime(), 'end prompt is at 4 AM on the next day');
}
{
  // the party started last night; the app is opened at 1 AM
  const plan = buildPlan([party], each, at(16, 1));
  eq(plan.map((p) => p.kind), ['end'], 'still running at 1 AM: only the 4 AM prompt remains');
  eq(plan[0].when.getTime(), at(16, 4).getTime(), 'the 4 AM prompt is not lost when the day changes');
}
{
  const answered = act({ outcome: 'on_time' });
  eq(buildPlan([answered], each, at(16, 1)).length, 0, 'no prompt once already answered');
}
{
  const plan = buildPlan([party], evening, at(14, 20));
  const review = plan.filter((p) => p.kind === 'review');
  eq(review.length, 1, 'evening review: one reminder for the party');
  eq(review[0].data.date, '2026-12-15', 'it belongs to the day the party started');
}
{
  eq(buildPlan([party], evening, at(16, 1)).filter((p) => p.kind === 'review').length, 0, 'no review for yesterday once it has passed');
  eq(buildPlan([party], off, at(14, 20)).map((p) => p.kind), ['start'], 'prompts off: only the start reminder');
}
{
  const old = act({ date: '2026-12-10', startMin: H(23), endMin: H(28) });
  eq(buildPlan([old], each, at(16, 1)).length, 0, 'an overnight activity from days ago is ignored');
}

console.log(`\nAll ${passed} overnight / time-input tests passed`);
