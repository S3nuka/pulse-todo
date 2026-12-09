import { AppSettings, DateKey, Task } from '../types/todo';
import { addDays, formatDateKey } from './recurrence';

const TASKS_STORAGE_KEY = 'pulsetodo.tasks.v1';
const SETTINGS_STORAGE_KEY = 'todo.settings.v2';

export const DEFAULT_CATEGORIES = ['Personal', 'Work', 'Health', 'Home', 'Study'];

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'light',
  phoneFrameOnDesktop: false,
  dayOffset: 0,
};

export function createSampleTasks(todayKey: DateKey = formatDateKey(new Date())): Task[] {
  const nowIso = new Date().toISOString();
  return [
    {
      id: 'sample-1',
      title: 'Morning hydration & vitamins',
      notes: '1 glass of water + multivitamin',
      kind: 'recurring',
      priority: 'high',
      sortOrder: 0,
      category: 'Health',
      scheduledDate: todayKey,
      scheduledTime: '08:00',
      completed: false,
      createdAt: nowIso,
      recurrence: {
        intervalValue: 1,
        intervalUnit: 'days',
        mode: 'fixed',
        startDate: todayKey,
        duration: { type: 'forever' },
        completedDates: [],
        skippedDates: [],
        history: [],
      },
    },
    {
      id: 'sample-2',
      title: 'Water indoor plants',
      notes: 'Living room & balcony herbs',
      kind: 'recurring',
      priority: 'medium',
      sortOrder: 0,
      category: 'Home',
      scheduledDate: todayKey,
      scheduledTime: '18:30',
      completed: false,
      createdAt: nowIso,
      recurrence: {
        intervalValue: 2,
        intervalUnit: 'days',
        mode: 'fixed',
        startDate: todayKey,
        duration: { type: 'days', totalDays: 30 },
        completedDates: [],
        skippedDates: [],
        history: [],
      },
    },
    {
      id: 'sample-3',
      title: 'Clean espresso machine',
      notes: 'Run descaling rinse 3 days after last clean',
      kind: 'recurring',
      priority: 'low',
      sortOrder: 0,
      category: 'Home',
      scheduledDate: addDays(todayKey, 1),
      completed: false,
      createdAt: nowIso,
      recurrence: {
        intervalValue: 3,
        intervalUnit: 'days',
        mode: 'after_completion',
        startDate: addDays(todayKey, 1),
        duration: { type: 'forever' },
        completedDates: [],
        skippedDates: [],
        history: [],
      },
    },
    {
      id: 'sample-4',
      title: 'Send project status update',
      notes: 'Include sprint milestones and next week goals',
      kind: 'one-time',
      priority: 'high',
      sortOrder: 1,
      category: 'Work',
      scheduledDate: todayKey,
      scheduledTime: '15:00',
      completed: false,
      createdAt: nowIso,
    },
    {
      id: 'sample-5',
      title: 'Book dentist checkup',
      notes: 'Call clinic in the morning',
      kind: 'one-time',
      priority: 'medium',
      sortOrder: 1,
      category: 'Personal',
      scheduledDate: addDays(todayKey, 2),
      scheduledTime: '10:30',
      completed: false,
      createdAt: nowIso,
    },
  ];
}

export function loadTasks(): Task[] {
  try {
    const raw = localStorage.getItem(TASKS_STORAGE_KEY);
    if (!raw) {
      const seeded = createSampleTasks();
      saveTasks(seeded);
      return seeded;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return createSampleTasks();
  }
}

export function saveTasks(tasks: Task[]): void {
  try {
    localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(tasks));
  } catch {
    // Ignore storage quota errors in private browsing
  }
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}
