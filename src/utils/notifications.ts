import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { Task } from '../types/todo';
import { computeNotificationPlans } from './notificationPlanner';

export {
  REMINDER_LEAD_OPTIONS,
  buildReminderFireDate,
  computeNotificationPlans,
  formatReminderShort,
  hashTaskIdToNotificationId,
  type NotificationChannelId,
  type ScheduledNotificationPlan,
} from './notificationPlanner';

export type NotificationPermissionState =
  | 'granted'
  | 'denied'
  | 'prompt'
  | 'unsupported';

const DAILY_ROLLING_DAYS = 7;
let channelsInitialized = false;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

async function ensureAndroidChannels(): Promise<void> {
  if (channelsInitialized || Platform.OS !== 'android') return;
  try {
    await Notifications.setNotificationChannelAsync('task-reminders', {
      name: 'Task Reminders',
      description: 'Timed reminders for scheduled tasks',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 180, 120, 180],
      lightColor: '#4a755b',
    });
    await Notifications.setNotificationChannelAsync('daily-reminders', {
      name: 'Daily Habit Reminders',
      description: 'Daily check-in reminders for everyday habits',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 160, 100, 160],
      lightColor: '#4a755b',
    });
    channelsInitialized = true;
  } catch {
    // Ignore channel errors on unsupported environments
  }
}

export async function getNotificationPermissionStatus(): Promise<NotificationPermissionState> {
  try {
    const { status } = await Notifications.getPermissionsAsync();
    if (status === 'granted') return 'granted';
    if (status === 'denied') return 'denied';
    return 'prompt';
  } catch {
    return 'unsupported';
  }
}

export async function requestNotificationPermission(): Promise<NotificationPermissionState> {
  try {
    await ensureAndroidChannels();
    const { status } = await Notifications.requestPermissionsAsync();
    if (status === 'granted') return 'granted';
    if (status === 'denied') return 'denied';
    return 'prompt';
  } catch {
    return 'unsupported';
  }
}

export async function syncTaskNotifications(
  tasks: Task[],
  enabled: boolean
): Promise<number> {
  try {
    await ensureAndroidChannels();
    await Notifications.cancelAllScheduledNotificationsAsync();

    if (!enabled) return 0;

    const perm = await Notifications.getPermissionsAsync();
    if (perm.status !== 'granted') return 0;

    const plans = computeNotificationPlans(tasks);
    let scheduledCount = 0;

    for (const plan of plans) {
      if (plan.repeatsDaily) {
        // Schedule a rolling 7-day window starting from plan.fireAt (today if incomplete, tomorrow if done today)
        for (let dayOffset = 0; dayOffset < DAILY_ROLLING_DAYS; dayOffset++) {
          const triggerDate = new Date(
            plan.fireAt.getTime() + dayOffset * 24 * 60 * 60 * 1000
          );
          await Notifications.scheduleNotificationAsync({
            content: {
              title: plan.title,
              body: plan.body,
              sound: true,
              data: { taskId: plan.taskId },
            },
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.DATE,
              date: triggerDate,
              channelId: Platform.OS === 'android' ? plan.channelId : undefined,
            },
          });
        }
        scheduledCount += 1;
      } else {
        await Notifications.scheduleNotificationAsync({
          content: {
            title: plan.title,
            body: plan.body,
            sound: true,
            data: { taskId: plan.taskId },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: plan.fireAt,
            channelId: Platform.OS === 'android' ? plan.channelId : undefined,
          },
        });
        scheduledCount += 1;
      }
    }

    return scheduledCount;
  } catch {
    return 0;
  }
}

export async function sendTestNotification(): Promise<boolean> {
  try {
    await ensureAndroidChannels();
    const { status } = await Notifications.requestPermissionsAsync();
    if (status !== 'granted') return false;

    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'PulseTodo Reminder',
        body: 'Notifications are active and ready for your tasks & daily habits.',
        sound: true,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: 2,
        channelId: Platform.OS === 'android' ? 'task-reminders' : undefined,
      },
    });
    return true;
  } catch {
    return false;
  }
}
