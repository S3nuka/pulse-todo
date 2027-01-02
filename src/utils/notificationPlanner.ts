import { DateKey, ReminderLeadMinutes, Task, TaskReminder } from '../types/todo';
import { isDailyCompletedOn } from './daily';
import { addDays, formatDateKey, formatTime12h, parseDateKey } from './recurrence';

export const REMINDER_LEAD_OPTIONS: Array<{
  value: ReminderLeadMinutes;
  label: string;
  shortLabel: string;
}> = [
  { value: 0, label: 'At time', shortLabel: 'At time' },
  { value: 10, label: '10 min before', shortLabel: '10m before' },
  { value: 30, label: '30 min before', shortLabel: '30m before' },
  { value: 60, label: '1 hour before', shortLabel: '1h before' },
];

export type NotificationChannelId = 'task-reminders' | 'daily-reminders';

export interface ScheduledNotificationPlan {
  id: number;
  taskId: string;
  title: string;
  body: string;
  fireAt: Date;
  channelId: NotificationChannelId;
  repeatsDaily: boolean;
}

export function formatReminderShort(reminder?: TaskReminder): string {
  if (!reminder?.enabled) return '';
  const match = REMINDER_LEAD_OPTIONS.find((opt) => opt.value === reminder.leadMinutes);
  return match ? match.shortLabel : 'Reminder';
}

export function hashTaskIdToNotificationId(taskId: string): number {
  let hash = 2166136261;
  for (let i = 0; i < taskId.length; i++) {
    hash ^= taskId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return 1000 + (Math.abs(hash) % 1_900_000_000);
}

export function buildReminderFireDate(
  dateKey: DateKey,
  time24: string,
  leadMinutes: number
): Date | null {
  const parts = time24.split(':').map(Number);
  if (parts.length < 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1])) {
    return null;
  }
  const [hours, minutes] = parts;
  const dt = parseDateKey(dateKey);
  dt.setHours(hours, minutes, 0, 0);
  return new Date(dt.getTime() - Math.max(0, leadMinutes) * 60_000);
}

function buildNotificationBody(
  isDaily: boolean,
  time24: string,
  leadMinutes: ReminderLeadMinutes
): string {
  const formattedTime = formatTime12h(time24);
  if (isDaily) {
    return leadMinutes > 0
      ? `Daily habit in ${leadMinutes === 60 ? '1 hour' : `${leadMinutes} min`} · ${formattedTime}`
      : `Time for your daily habit · ${formattedTime}`;
  }
  return leadMinutes > 0
    ? `Due in ${leadMinutes === 60 ? '1 hour' : `${leadMinutes} min`} · ${formattedTime}`
    : `Scheduled for ${formattedTime}`;
}

/**
 * Pure planner that computes every upcoming notification to schedule for the current task list.
 */
export function computeNotificationPlans(
  tasks: Task[],
  now = new Date()
): ScheduledNotificationPlan[] {
  const todayKey = formatDateKey(now);
  const tomorrowKey = addDays(todayKey, 1);
  const plans: ScheduledNotificationPlan[] = [];

  for (const task of tasks) {
    if (!task.reminder?.enabled || !task.scheduledTime) continue;

    const leadMinutes = task.reminder.leadMinutes;
    const id = hashTaskIdToNotificationId(task.id);

    if (task.kind === 'daily') {
      const doneToday = isDailyCompletedOn(task, todayKey);
      const todayFire = buildReminderFireDate(todayKey, task.scheduledTime, leadMinutes);
      const useToday =
        !doneToday && todayFire !== null && todayFire.getTime() > now.getTime();
      const fireAt = useToday
        ? todayFire
        : buildReminderFireDate(tomorrowKey, task.scheduledTime, leadMinutes);

      if (!fireAt) continue;

      plans.push({
        id,
        taskId: task.id,
        title: task.title,
        body: buildNotificationBody(true, task.scheduledTime, leadMinutes),
        fireAt,
        channelId: 'daily-reminders',
        repeatsDaily: true,
      });
      continue;
    }

    if (task.completed) continue;

    const fireAt = buildReminderFireDate(
      task.scheduledDate,
      task.scheduledTime,
      leadMinutes
    );
    if (!fireAt || fireAt.getTime() <= now.getTime()) continue;

    plans.push({
      id,
      taskId: task.id,
      title: task.title,
      body: buildNotificationBody(false, task.scheduledTime, leadMinutes),
      fireAt,
      channelId: 'task-reminders',
      repeatsDaily: false,
    });
  }

  return plans.sort((a, b) => a.fireAt.getTime() - b.fireAt.getTime());
}
