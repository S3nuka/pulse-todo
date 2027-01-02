import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppSettings, DateKey, Task } from '../types/todo';
import { addDays, formatDateKey } from './recurrence';

export const LEGACY_TASKS_STORAGE_KEY = 'pulsetodo.tasks.v1';
export const LEGACY_SETTINGS_STORAGE_KEY = 'todo.settings.v2';
const MIGRATION_DONE_KEY = 'pulsetodo.capacitor_migrated.v1';

export const DEFAULT_CATEGORIES = ['Personal', 'Work', 'Health', 'Home', 'Study'];

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'light',
  phoneFrameOnDesktop: false,
  dayOffset: 0,
  notificationsEnabled: true,
  hapticsEnabled: true,
};

export function createSampleTasks(todayKey: DateKey = formatDateKey(new Date())): Task[] {
  const nowIso = new Date().toISOString();
  return [
    {
      id: 'sample-daily-1',
      title: 'Read 20 pages',
      notes: 'Fiction or non-fiction before bed',
      kind: 'daily',
      priority: 'high',
      sortOrder: 0,
      category: 'Personal',
      scheduledDate: todayKey,
      scheduledTime: '21:00',
      reminder: { enabled: true, leadMinutes: 10 },
      completed: false,
      createdAt: nowIso,
      daily: {
        completedDates: [
          addDays(todayKey, -5),
          addDays(todayKey, -4),
          addDays(todayKey, -2),
          addDays(todayKey, -1),
        ],
      },
    },
    {
      id: 'sample-daily-2',
      title: 'Morning hydration & vitamins',
      notes: '1 glass of water + multivitamin',
      kind: 'daily',
      priority: 'medium',
      sortOrder: 0,
      category: 'Health',
      scheduledDate: todayKey,
      scheduledTime: '08:00',
      reminder: { enabled: true, leadMinutes: 0 },
      completed: false,
      createdAt: nowIso,
      daily: {
        completedDates: [
          addDays(todayKey, -3),
          addDays(todayKey, -2),
          addDays(todayKey, -1),
        ],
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
      reminder: { enabled: true, leadMinutes: 0 },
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
      reminder: { enabled: true, leadMinutes: 10 },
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

/**
 * Normalizes imported or Capacitor-migrated tasks.
 * Automatically upgrades forever every-1-day recurring tasks into dedicated Daily habits
 * while preserving their completion history.
 */
export function normalizeImportedTasks(raw: unknown): Task[] | null {
  if (!Array.isArray(raw)) return null;
  const todayKey = formatDateKey(new Date());
  const nowIso = new Date().toISOString();

  const out: Task[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const t = item as Partial<Task>;
    if (!t.title || typeof t.title !== 'string') continue;

    const isLegacyForeverDaily =
      t.kind === 'recurring' &&
      !t.completed &&
      t.recurrence?.intervalValue === 1 &&
      t.recurrence?.intervalUnit === 'days' &&
      t.recurrence?.duration?.type === 'forever';

    if (isLegacyForeverDaily && t.recurrence) {
      out.push({
        id: t.id ?? `task-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title: t.title,
        notes: t.notes ?? '',
        kind: 'daily',
        priority: t.priority ?? 'medium',
        sortOrder: t.sortOrder,
        category: t.category ?? 'Personal',
        scheduledDate: t.scheduledDate ?? todayKey,
        scheduledTime: t.scheduledTime,
        reminder: t.reminder,
        completed: false,
        createdAt: t.createdAt ?? nowIso,
        daily: {
          completedDates: Array.isArray(t.recurrence.completedDates)
            ? [...t.recurrence.completedDates]
            : [],
        },
      });
      continue;
    }

    out.push({
      id: t.id ?? `task-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title: t.title,
      notes: t.notes ?? '',
      kind: t.kind === 'daily' || t.kind === 'recurring' ? t.kind : 'one-time',
      priority: t.priority ?? 'medium',
      sortOrder: t.sortOrder,
      category: t.category ?? 'Personal',
      scheduledDate: t.scheduledDate ?? todayKey,
      scheduledTime: t.scheduledTime,
      reminder: t.reminder,
      completed: Boolean(t.completed),
      completedAt: t.completedAt,
      createdAt: t.createdAt ?? nowIso,
      recurrence: t.recurrence,
      daily:
        t.kind === 'daily'
          ? { completedDates: t.daily?.completedDates ?? [] }
          : undefined,
    });
  }

  return out;
}

export async function loadTasks(): Promise<{ tasks: Task[]; isSeeded: boolean }> {
  try {
    const raw = await AsyncStorage.getItem(LEGACY_TASKS_STORAGE_KEY);
    if (!raw) {
      const seeded = createSampleTasks();
      await saveTasks(seeded);
      return { tasks: seeded, isSeeded: true };
    }
    const parsed = JSON.parse(raw);
    return {
      tasks: Array.isArray(parsed) ? (parsed as Task[]) : [],
      isSeeded: false,
    };
  } catch {
    return { tasks: createSampleTasks(), isSeeded: true };
  }
}

export async function saveTasks(tasks: Task[]): Promise<void> {
  try {
    await AsyncStorage.setItem(LEGACY_TASKS_STORAGE_KEY, JSON.stringify(tasks));
  } catch {
    // Ignore storage quota errors
  }
}

export async function loadSettings(): Promise<AppSettings> {
  try {
    const raw = await AsyncStorage.getItem(LEGACY_SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<AppSettings>) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  try {
    await AsyncStorage.setItem(LEGACY_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}

export async function hasCompletedCapacitorMigration(): Promise<boolean> {
  try {
    const flag = await AsyncStorage.getItem(MIGRATION_DONE_KEY);
    return flag === 'true';
  } catch {
    return true;
  }
}

export async function markCapacitorMigrationDone(): Promise<void> {
  try {
    await AsyncStorage.setItem(MIGRATION_DONE_KEY, 'true');
  } catch {
    // Ignore
  }
}
