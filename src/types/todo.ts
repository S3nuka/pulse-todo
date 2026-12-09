export type DateKey = string; // YYYY-MM-DD in local time

export type TaskKind = 'one-time' | 'recurring';
export type Priority = 'low' | 'medium' | 'high';
export type RecurrenceMode = 'fixed' | 'after_completion';
export type IntervalUnit = 'days' | 'weeks';

export type RecurrenceDuration =
  | { type: 'forever' }
  | { type: 'occurrences'; maxOccurrences: number }
  | { type: 'days'; totalDays: number }
  | { type: 'until_date'; endDate: DateKey };

export interface CompletionRecord {
  completedOn: DateKey;
  dueDateBeforeCompletion: DateKey;
  timestamp: string;
}

export interface RecurrenceRule {
  intervalValue: number; // e.g. 1 = daily, 2 = every 2 days
  intervalUnit: IntervalUnit;
  mode: RecurrenceMode;
  startDate: DateKey;
  duration: RecurrenceDuration;
  completedDates: DateKey[];
  skippedDates: DateKey[];
  history: CompletionRecord[];
}

export interface Task {
  id: string;
  title: string;
  notes: string;
  kind: TaskKind;
  priority: Priority;
  sortOrder?: number;
  category: string;
  scheduledDate: DateKey; // For recurring tasks, this is the next active due date
  scheduledTime?: string; // Optional HH:MM (24h)
  completed: boolean; // For one-time tasks: done; for recurring: archived/series finished
  completedAt?: string;
  createdAt: string;
  recurrence?: RecurrenceRule;
}

export interface AppSettings {
  theme: 'dark' | 'light';
  phoneFrameOnDesktop: boolean;
  dayOffset: number; // Browser test helper: shift "today" by N days
}

export type ActiveTab = 'today' | 'schedule' | 'settings';
