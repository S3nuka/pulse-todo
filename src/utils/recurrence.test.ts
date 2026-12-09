import { describe, expect, it } from 'vitest';
import { Task } from '../types/todo';
import {
  addDays,
  completeTaskForDate,
  diffDays,
  projectOccurrencesInRange,
  skipRecurringOccurrence,
  undoTaskCompletion,
} from './recurrence';

function makeRecurringTask(overrides: Partial<Task> = {}): Task {
  return {
    id: 't1',
    title: 'Water plants',
    notes: '',
    kind: 'recurring',
    priority: 'medium',
    category: 'Home',
    scheduledDate: '2026-11-30',
    completed: false,
    createdAt: '2026-11-30T08:00:00.000Z',
    recurrence: {
      intervalValue: 2,
      intervalUnit: 'days',
      mode: 'fixed',
      startDate: '2026-11-30',
      duration: { type: 'forever' },
      completedDates: [],
      skippedDates: [],
      history: [],
    },
    ...overrides,
  };
}

describe('date math', () => {
  it('adds days accurately across month boundaries', () => {
    expect(addDays('2026-11-30', 2)).toBe('2026-12-02');
    expect(diffDays('2026-11-30', '2026-12-02')).toBe(2);
  });
});

describe('fixed recurrence schedule', () => {
  it('advances every 2 days from start date when completed on time', () => {
    const task = makeRecurringTask();
    const afterFirst = completeTaskForDate(task, '2026-11-30');
    expect(afterFirst.scheduledDate).toBe('2026-12-02');
    expect(afterFirst.completed).toBe(false);

    const afterSecond = completeTaskForDate(afterFirst, '2026-12-02');
    expect(afterSecond.scheduledDate).toBe('2026-12-04');
  });

  it('snaps overdue fixed tasks to the next fixed grid slot after completion date', () => {
    const task = makeRecurringTask(); // Nov 30, Dec 2, Dec 4, Dec 6...
    // Completed 3 days late on Dec 3 -> next slot on fixed 2-day grid after Dec 3 is Dec 4
    const updated = completeTaskForDate(task, '2026-12-03');
    expect(updated.scheduledDate).toBe('2026-12-04');
  });
});

describe('after-completion recurrence schedule', () => {
  it('schedules next due date N days after actual completion date', () => {
    const task = makeRecurringTask({
      recurrence: {
        intervalValue: 2,
        intervalUnit: 'days',
        mode: 'after_completion',
        startDate: '2026-11-30',
        duration: { type: 'forever' },
        completedDates: [],
        skippedDates: [],
        history: [],
      },
    });

    // Completed 1 day late on Dec 1 -> next due is Dec 3 (Dec 1 + 2 days)
    const updated = completeTaskForDate(task, '2026-12-01');
    expect(updated.scheduledDate).toBe('2026-12-03');
  });
});

describe('recurrence duration limits', () => {
  it('completes series after maxOccurrences', () => {
    const task = makeRecurringTask({
      recurrence: {
        intervalValue: 2,
        intervalUnit: 'days',
        mode: 'fixed',
        startDate: '2026-11-30',
        duration: { type: 'occurrences', maxOccurrences: 2 },
        completedDates: [],
        skippedDates: [],
        history: [],
      },
    });

    const step1 = completeTaskForDate(task, '2026-11-30');
    expect(step1.completed).toBe(false);
    expect(step1.scheduledDate).toBe('2026-12-02');

    const step2 = completeTaskForDate(step1, '2026-12-02');
    expect(step2.completed).toBe(true);
  });

  it('stops series after totalDays duration', () => {
    const task = makeRecurringTask({
      recurrence: {
        intervalValue: 2,
        intervalUnit: 'days',
        mode: 'fixed',
        startDate: '2026-11-30',
        // 3 days total: Nov 30, Dec 1, Dec 2
        duration: { type: 'days', totalDays: 3 },
        completedDates: [],
        skippedDates: [],
        history: [],
      },
    });

    const step1 = completeTaskForDate(task, '2026-11-30');
    expect(step1.completed).toBe(false);
    expect(step1.scheduledDate).toBe('2026-12-02');

    // Next slot Dec 4 is beyond Dec 2 end date
    const step2 = completeTaskForDate(step1, '2026-12-02');
    expect(step2.completed).toBe(true);
  });

  it('stops series after until_date', () => {
    const task = makeRecurringTask({
      recurrence: {
        intervalValue: 2,
        intervalUnit: 'days',
        mode: 'fixed',
        startDate: '2026-11-30',
        duration: { type: 'until_date', endDate: '2026-12-02' },
        completedDates: [],
        skippedDates: [],
        history: [],
      },
    });

    const step1 = completeTaskForDate(task, '2026-11-30');
    expect(step1.scheduledDate).toBe('2026-12-02');
    const step2 = completeTaskForDate(step1, '2026-12-02');
    expect(step2.completed).toBe(true);
  });
});

describe('skip, undo, and projection', () => {
  it('undoes completion cleanly and restores previous due date', () => {
    const task = makeRecurringTask();
    const done = completeTaskForDate(task, '2026-11-30');
    expect(done.scheduledDate).toBe('2026-12-02');

    const undone = undoTaskCompletion(done, '2026-11-30');
    expect(undone.scheduledDate).toBe('2026-11-30');
    expect(undone.completed).toBe(false);
    expect(undone.recurrence?.completedDates).toEqual([]);
  });

  it('skips an occurrence without counting toward completedDates', () => {
    const task = makeRecurringTask();
    const skipped = skipRecurringOccurrence(task, '2026-11-30');
    expect(skipped.scheduledDate).toBe('2026-12-02');
    expect(skipped.recurrence?.completedDates).toEqual([]);
    expect(skipped.recurrence?.skippedDates).toEqual(['2026-11-30']);
  });

  it('projects upcoming occurrences inside a date range', () => {
    const task = makeRecurringTask();
    const dates = projectOccurrencesInRange(task, '2026-11-30', '2026-12-06');
    expect(dates).toEqual(['2026-11-30', '2026-12-02', '2026-12-04', '2026-12-06']);
  });
});
