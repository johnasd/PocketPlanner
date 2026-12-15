import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, StatusBar, useColorScheme, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import ActivityEditor from './src/components/ActivityEditor';
import CalendarModal from './src/components/CalendarModal';
import SettingsModal from './src/components/SettingsModal';
import {
  datesWithActivities,
  deleteActivity,
  getSettings,
  loadDay,
  loadFrom,
  saveActivity,
  saveSettings,
  setOutcome,
  setOutcomes,
  setRemind,
} from './src/db';
import { ISODate, addDays, toISO } from './src/dates';
import { rescheduleAll, setupNotifications, subscribeToResponses } from './src/notifications';
import DayScreen from './src/screens/DayScreen';
import { ThemeContext, darkColors, lightColors } from './src/theme';
import { Activity, ActivityDraft, DEFAULT_SETTINGS, Outcome, Settings } from './src/types';

export default function App() {
  const [now, setNow] = useState(new Date());
  const today = toISO(now);

  const [date, setDate] = useState<ISODate>(today);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [ready, setReady] = useState(false);

  const phoneScheme = useColorScheme();
  const resolved = settings.theme === 'system' ? (phoneScheme === 'light' ? 'light' : 'dark') : settings.theme;
  const colors = resolved === 'light' ? lightColors : darkColors;

  const [calendarOpen, setCalendarOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [editor, setEditor] = useState<{ open: boolean; activity: Activity | null }>({
    open: false,
    activity: null,
  });

  // Refs let long-lived callbacks (notification taps) see the latest values.
  const dateRef = useRef(date);
  const settingsRef = useRef(settings);
  dateRef.current = date;
  settingsRef.current = settings;

  const reloadDay = useCallback(async (d: ISODate) => {
    setActivities(await loadDay(d));
  }, []);

  const reschedule = useCallback(async (s: Settings) => {
    try {
      // Start from yesterday so an overnight activity that is still running keeps its end-of-activity prompt.
      const upcoming = await loadFrom(addDays(toISO(new Date()), -1));
      await rescheduleAll(upcoming, s);
    } catch (e) {
      console.warn('Could not update reminders', e);
    }
  }, []);

  // First launch
  useEffect(() => {
    (async () => {
      await setupNotifications().catch((e) => console.warn('Notification setup failed', e));
      const s = await getSettings();
      setSettings(s);
      await reloadDay(dateRef.current);
      setReady(true);
      reschedule(s);
    })();
  }, []);

  // Load the day whenever the selected date changes
  useEffect(() => {
    if (ready) reloadDay(date);
  }, [date, ready]);

  // Keep "now" fresh, and refresh the rolling reminder window when returning to the app
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30_000);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        setNow(new Date());
        reloadDay(dateRef.current);
        reschedule(settingsRef.current);
      }
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, []);

  // Notification taps and button presses
  useEffect(() => {
    return subscribeToResponses({
      onOutcome: async (id, outcome) => {
        await setOutcome(id, outcome);
        await reloadDay(dateRef.current);
        reschedule(settingsRef.current);
      },
      onOpenDate: (d) => setDate(d),
    });
  }, []);

  const afterChange = async () => {
    await reloadDay(dateRef.current);
    reschedule(settingsRef.current);
  };

  const handleSave = async (draft: ActivityDraft) => {
    await saveActivity(draft);
    setEditor({ open: false, activity: null });
    await afterChange();
  };

  const handleDelete = async (id: number) => {
    await deleteActivity(id);
    setEditor({ open: false, activity: null });
    await afterChange();
  };

  const handleToggleRemind = async (a: Activity) => {
    await setRemind(a.id, !a.remind);
    await afterChange();
  };

  const handleOutcome = async (a: Activity, o: Outcome | null) => {
    await setOutcome(a.id, o);
    await afterChange();
  };

  const handleMarkAll = async (ids: number[]) => {
    await setOutcomes(ids, 'on_time');
    await afterChange();
  };

  const handleSettings = async (s: Settings) => {
    setSettings(s);
    await saveSettings(s);
    reschedule(s);
  };

  // New activities default to the next full hour today, or 9:00 AM on other days
  const defaultStartMin = date === today ? Math.min(23 * 60, (now.getHours() + 1) * 60) : 9 * 60;

  if (!ready) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  return (
    <ThemeContext.Provider value={colors}>
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
        <StatusBar barStyle={resolved === 'light' ? 'dark-content' : 'light-content'} />
        <DayScreen
          date={date}
          today={today}
          now={now}
          activities={activities}
          onChangeDate={setDate}
          onOpenCalendar={() => setCalendarOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
          onAdd={() => setEditor({ open: true, activity: null })}
          onEdit={(a) => setEditor({ open: true, activity: a })}
          onToggleRemind={handleToggleRemind}
          onOutcome={handleOutcome}
          onMarkAllOnTime={handleMarkAll}
        />

        <CalendarModal
          visible={calendarOpen}
          selected={date}
          today={today}
          onSelect={(d) => {
            setDate(d);
            setCalendarOpen(false);
          }}
          onClose={() => setCalendarOpen(false)}
          onLoadMarked={datesWithActivities}
        />

        <ActivityEditor
          visible={editor.open}
          date={date}
          activity={editor.activity}
          defaultStartMin={defaultStartMin}
          onSave={handleSave}
          onDelete={handleDelete}
          onClose={() => setEditor({ open: false, activity: null })}
        />

        <SettingsModal
          visible={settingsOpen}
          settings={settings}
          onChange={handleSettings}
          onClose={() => setSettingsOpen(false)}
        />
      </SafeAreaView>
    </SafeAreaProvider>
    </ThemeContext.Provider>
  );
}
