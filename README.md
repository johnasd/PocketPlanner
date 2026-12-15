# DayPlanner (working name)

Plan your days ahead and keep a diary of what you actually did.

## Features

- **Pick any date** from a calendar popup (dots mark days that have activities). Past dates are your diary, future dates are your plan.
- **Activities** with a start time, end time and notes. Type the hour and minute straight into the boxes, or tap − / + (1 minute per tap). Quick-pick chips for common ones: Wake up, Breakfast, Commute, Go to work, Meeting, Lunch, Out of office, Visit doctor, Errands, Workout, Dinner, Family time, Study, Sleep.
- **Activities can run past midnight.** Pick 11:00 PM until 4:00 AM and the app understands it ends the next day. The 12:00 AM to 4:00 AM part appears on the next day automatically. It is still one activity, so editing, deleting and check-ins happen once. Check-ins wait until the whole thing is over.
- **Reminder toggle on every activity** (the bell). Off means no notification.
- **Alarm style** (e.g. Wake up): louder channel, rings 5 times one minute apart until you tap it.
- **Check-ins** (Settings, the gear icon). Choose how you want to be asked whether you did something on time, late, or skipped it:
  - *Once in the evening* (default): one "Review your day" nudge.
  - *After each activity*: a notification at the end with On time / Late / Skipped buttons you can tap without opening the app.
  - *Never ask*: review in the app yourself.
- Ended activities show On time / Late / Skipped buttons directly on the card, plus "Mark all as on time" for the lazy-but-honest case.
- **Appearance** (gear icon): Light, Dark, or follow the phone's setting.
- Everything is stored on the phone (SQLite). No account, no server.

## Install into your existing Expo project

No new packages are needed. In your `shifthabits` project folder:

1. Delete the old `src/` and `tests/` folders.
2. Copy `App.tsx`, `src/` and `tests/` from this zip into the project (replace `App.tsx`).
3. Restart with a cleared cache: stop the server with Ctrl+C, then run `npx expo start -c` and press `i`.

The old habit data is not shown (this version uses a new database file), and old reminders are cleared automatically on first launch.

## Run the logic tests (no phone needed)

From the project folder (the one with `package.json`):

```bash
npx -p typescript tsc --ignoreConfig --outDir .test-build --module commonjs --target es2020 --strict --skipLibCheck src/dates.ts src/time.ts src/types.ts src/plan.ts src/dayItems.ts tests/logic.test.ts tests/overnight.test.ts
node .test-build/tests/logic.test.js
node .test-build/tests/overnight.test.js
```

`logic.test.ts` covers time formatting, the calendar grid and reminder planning.
`overnight.test.ts` covers typing times, 1-minute steps, activities that cross midnight, the next-day view and reminders for them.
Each prints `ok` lines and ends with a line saying all tests passed. A failure prints `FAIL` with what was expected.

## Things to know

- **Alarms are notifications, not the phone's built-in alarm clock.** Neither iOS nor Android lets an Expo app create a real system alarm. Alarm style gets as close as possible (loud channel on Android, repeated rings), but it will not ring through Silent mode on iPhone, and it can be blocked by Do Not Disturb. For a critical wake-up, keep your phone's own alarm too until we build a native version.
- **Reminders are planned 7 days ahead** (iOS allows about 64 pending notifications). Opening the app refreshes the window. If you don't open the app for more than a week, reminders stop until you do.
- **Allow notifications** when the phone asks, or nothing will fire.
- Test reminders with an activity 2 minutes from now.
- Button taps on notifications may behave differently in Expo Go than in a real build.

## Not built yet

- Repeating activities (every weekday, etc.)
- Daily journal note and search/stats across past days
- Cloud backup, widgets, and the paid upgrade
