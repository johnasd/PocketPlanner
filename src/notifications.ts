import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { ALARM_REPEATS, alarmFollowUpId, buildPlan } from './plan';
import { Activity, Outcome, Settings } from './types';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

const CHECKIN_CATEGORY = 'checkin';

export async function setupNotifications() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Reminders',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
    await Notifications.setNotificationChannelAsync('alarm', {
      name: 'Alarms',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 500, 300, 500, 300, 500],
      sound: 'default',
      bypassDnd: false,
    });
  }
  // Buttons shown on the "How did it go?" notification.
  await Notifications.setNotificationCategoryAsync(CHECKIN_CATEGORY, [
    { identifier: 'on_time', buttonTitle: '✅ On time', options: { opensAppToForeground: false } },
    { identifier: 'late', buttonTitle: '⏰ Late', options: { opensAppToForeground: false } },
    { identifier: 'skipped', buttonTitle: '⏭️ Skipped', options: { opensAppToForeground: false } },
  ]);
}

async function ensurePermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted;
}

/** Throw away everything scheduled and schedule the current plan again. */
export async function rescheduleAll(activities: Activity[], settings: Settings) {
  await Notifications.cancelAllScheduledNotificationsAsync();

  const plan = buildPlan(activities, settings, new Date());
  if (plan.length === 0) return;
  if (!(await ensurePermission())) return;

  for (const p of plan) {
    try {
      await Notifications.scheduleNotificationAsync({
        identifier: p.id,
        content: {
          title: p.title,
          body: p.body,
          data: p.data,
          sound: 'default',
          categoryIdentifier: p.kind === 'end' ? CHECKIN_CATEGORY : undefined,
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: p.when,
          channelId: p.kind === 'alarm' ? 'alarm' : 'default',
        },
      });
    } catch (e) {
      console.warn('Could not schedule notification', p.id, e);
    }
  }
}

async function cancelAlarmFollowUps(activityId: number) {
  for (let k = 1; k <= ALARM_REPEATS; k++) {
    await Notifications.cancelScheduledNotificationAsync(alarmFollowUpId(activityId, k)).catch(() => {});
  }
}

interface ResponseHandlers {
  onOutcome: (activityId: number, outcome: Outcome) => void;
  onOpenDate: (date: string) => void;
}

/** Reacts to the user tapping a notification or one of its buttons. Returns an unsubscribe function. */
export function subscribeToResponses(h: ResponseHandlers) {
  const sub = Notifications.addNotificationResponseReceivedListener((response: any) => {
    const data = (response.notification.request.content.data ?? {}) as {
      kind?: string;
      date?: string;
      activityId?: number;
    };
    const action: string = response.actionIdentifier;

    // Tapping an alarm stops the remaining repeats.
    if (data.kind === 'alarm' && data.activityId !== undefined) {
      cancelAlarmFollowUps(data.activityId);
    }
    if (
      (action === 'on_time' || action === 'late' || action === 'skipped') &&
      data.activityId !== undefined
    ) {
      h.onOutcome(data.activityId, action);
      return;
    }
    if (data.date) h.onOpenDate(data.date);
  });
  return () => sub.remove();
}
