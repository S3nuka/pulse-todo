import { describe, expect, it } from 'vitest';
import { Task } from '../types/todo';
import {
  computeDailyStreak,
  getLast7Days,
  isDailyCompletedOn,
  toggleDailyCompletion,
} from './daily';

function makeDailyTask(completedDates: string[] = []): Task {
  return {
    id: 'daily-read',
    title: 'Read 20 pages',
    notes: '',
    kind: 'daily',
    priority: 'high',
    category: 'Personal',
    scheduledDate: '2026-12-01',
    scheduledTime: '21:00',
    completed: false,
    createdAt: '2026-12-01T08:00:00.000Z',
    daily: { completedDates },
  };
}

describe('daily habit completion & streaks', () => {
  it('toggles completion for a specific day without duplicating dates', () => {
    const task = makeDailyTask(['2026-12-09']);
    expect(isDailyCompletedOn(task, '2026-12-10')).toBe(false);

    const checked = toggleDailyCompletion(task, '2026-12-10');
    expect(isDailyCompletedOn(checked, '2026-12-10')).toBe(true);
    expect(checked.daily?.completedDates).toEqual(['2026-12-09', '2026-12-10']);

    const unchecked = toggleDailyCompletion(checked, '2026-12-10');
    expect(isDailyCompletedOn(unchecked, '2026-12-10')).toBe(false);
    expect(unchecked.daily?.completedDates).toEqual(['2026-12-09']);
  });

  it('keeps active streak alive through yesterday before today is checked off', () => {
    const streak = computeDailyStreak(
      ['2026-12-07', '2026-12-08', '2026-12-09'],
      '2026-12-10'
    );
    expect(streak.current).toBe(3);
    expect(streak.best).toBe(3);
  });

  it('increments current streak when today is completed', () => {
    const streak = computeDailyStreak(
      ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10'],
      '2026-12-10'
    );
    expect(streak.current).toBe(4);
    expect(streak.best).toBe(4);
  });

  it('resets current streak to 0 when missed for 2+ days while preserving best streak', () => {
    const streak = computeDailyStreak(
      ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'],
      '2026-12-10'
    );
    expect(streak.current).toBe(0);
    expect(streak.best).toBe(4);
  });

  it('builds a 7-day trailing dot window ending on today', () => {
    const dots = getLast7Days(['2026-12-05', '2026-12-09', '2026-12-10'], '2026-12-10');
    expect(dots).toHaveLength(7);
    expect(dots[0].dateKey).toBe('2026-12-04');
    expect(dots[6].dateKey).toBe('2026-12-10');
    expect(dots[6].isToday).toBe(true);
    expect(dots.map((d) => d.completed)).toEqual([
      false,
      true,
      false,
      false,
      false,
      true,
      true,
    ]);
  });
});
