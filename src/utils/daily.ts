import { DateKey, Task } from '../types/todo';
import { addDays, diffDays, parseDateKey } from './recurrence';

export interface DailyStreakStats {
  current: number;
  best: number;
}

export interface DailyDotDay {
  dateKey: DateKey;
  shortLabel: string;
  dayName: string;
  isToday: boolean;
  completed: boolean;
}

export function isDailyTask(task: Task): boolean {
  return task.kind === 'daily';
}

export function getDailyCompletedDates(task: Task): DateKey[] {
  return task.daily?.completedDates ?? [];
}

export function isDailyCompletedOn(task: Task, dateKey: DateKey): boolean {
  return getDailyCompletedDates(task).includes(dateKey);
}

export function toggleDailyCompletion(task: Task, dateKey: DateKey): Task {
  if (task.kind !== 'daily') return task;
  const existing = getDailyCompletedDates(task);
  const alreadyDone = existing.includes(dateKey);
  const nextDates = alreadyDone
    ? existing.filter((d) => d !== dateKey)
    : [...existing, dateKey].sort();

  return {
    ...task,
    completed: false,
    daily: {
      completedDates: nextDates,
    },
  };
}

/**
 * Computes current active streak (ending today, or yesterday if today isn't checked off yet)
 * and best all-time consecutive streak.
 */
export function computeDailyStreak(
  completedDates: DateKey[],
  todayKey: DateKey
): DailyStreakStats {
  const uniqueSorted = Array.from(new Set(completedDates)).sort();
  if (uniqueSorted.length === 0) {
    return { current: 0, best: 0 };
  }

  let best = 1;
  let running = 1;
  for (let i = 1; i < uniqueSorted.length; i++) {
    if (diffDays(uniqueSorted[i - 1], uniqueSorted[i]) === 1) {
      running += 1;
      if (running > best) best = running;
    } else {
      running = 1;
    }
  }

  const completedSet = new Set(uniqueSorted);
  const yesterdayKey = addDays(todayKey, -1);
  let anchor: DateKey | null = null;
  if (completedSet.has(todayKey)) {
    anchor = todayKey;
  } else if (completedSet.has(yesterdayKey)) {
    anchor = yesterdayKey;
  }

  let current = 0;
  if (anchor) {
    let cursor = anchor;
    while (completedSet.has(cursor)) {
      current += 1;
      cursor = addDays(cursor, -1);
    }
  }

  return { current, best };
}

/**
 * Returns the trailing 7 days ending on `todayKey` (oldest -> today) for 7-day dot strips.
 */
export function getLast7Days(
  completedDates: DateKey[],
  todayKey: DateKey
): DailyDotDay[] {
  const completedSet = new Set(completedDates);
  const out: DailyDotDay[] = [];

  for (let offset = -6; offset <= 0; offset++) {
    const dateKey = addDays(todayKey, offset);
    const dt = parseDateKey(dateKey);
    const dayName = dt.toLocaleDateString('en-US', { weekday: 'short' });
    out.push({
      dateKey,
      shortLabel: dayName.charAt(0),
      dayName,
      isToday: offset === 0,
      completed: completedSet.has(dateKey),
    });
  }

  return out;
}
