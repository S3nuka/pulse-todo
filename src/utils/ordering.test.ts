import { describe, expect, it } from 'vitest';
import { Task } from '../types/todo';
import {
  getNextSortOrderForPriority,
  groupTasksByPriority,
  groupUpcomingTasksByDate,
  reorderSubsetWithinPriority,
  sortTasksByPriorityAndOrder,
} from './ordering';

function makeTask(
  id: string,
  priority: Task['priority'],
  sortOrder?: number,
  scheduledDate = '2026-11-30',
  completed = false
): Task {
  return {
    id,
    title: `Task ${id}`,
    notes: '',
    kind: 'one-time',
    priority,
    sortOrder,
    category: 'Personal',
    scheduledDate,
    completed,
    createdAt: '2026-11-30T08:00:00.000Z',
  };
}

describe('priority grouping and ordering', () => {
  it('sorts tasks by high -> medium -> low and then by sortOrder', () => {
    const tasks = [
      makeTask('l1', 'low', 0),
      makeTask('h2', 'high', 1),
      makeTask('m1', 'medium', 0),
      makeTask('h1', 'high', 0),
    ];

    const sorted = sortTasksByPriorityAndOrder(tasks);
    expect(sorted.map((t) => t.id)).toEqual(['h1', 'h2', 'm1', 'l1']);

    const grouped = groupTasksByPriority(tasks);
    expect(grouped.high.map((t) => t.id)).toEqual(['h1', 'h2']);
    expect(grouped.medium.map((t) => t.id)).toEqual(['m1']);
    expect(grouped.low.map((t) => t.id)).toEqual(['l1']);
  });

  it('reorders a visible subset within its priority without disturbing hidden tasks', () => {
    const tasks = [
      makeTask('h1', 'high', 0), // visible
      makeTask('h2', 'high', 1), // hidden (e.g. tomorrow)
      makeTask('h3', 'high', 2), // visible
      makeTask('h4', 'high', 3), // hidden
      makeTask('h5', 'high', 4), // visible
      makeTask('m1', 'medium', 0),
    ];

    // User drags h5 above h1 in Today view: [h1, h3, h5] -> [h5, h1, h3]
    const updated = reorderSubsetWithinPriority(tasks, 'high', ['h5', 'h1', 'h3']);

    const highOrdered = sortTasksByPriorityAndOrder(
      updated.filter((t) => t.priority === 'high')
    );
    expect(highOrdered.map((t) => t.id)).toEqual(['h5', 'h2', 'h1', 'h4', 'h3']);
    // Medium priority untouched
    expect(updated.find((t) => t.id === 'm1')?.sortOrder).toBe(0);
  });

  it('computes the next sortOrder for a priority level', () => {
    const tasks = [
      makeTask('h1', 'high', 0),
      makeTask('h2', 'high', 3),
      makeTask('m1', 'medium', 5),
    ];
    expect(getNextSortOrderForPriority(tasks, 'high')).toBe(4);
    expect(getNextSortOrderForPriority(tasks, 'low')).toBe(0);
  });

  it('groups upcoming tasks chronologically by date and priority within each date', () => {
    const tasks = [
      makeTask('today', 'high', 0, '2026-12-09'),
      makeTask('d2_low', 'low', 0, '2026-12-12'),
      makeTask('d1_med', 'medium', 0, '2026-12-10'),
      makeTask('d1_high', 'high', 0, '2026-12-10'),
      makeTask('d2_high', 'high', 0, '2026-12-12'),
      makeTask('done_future', 'high', 0, '2026-12-11', true),
    ];

    const groups = groupUpcomingTasksByDate(tasks, '2026-12-09');
    expect(groups.map((g) => g.date)).toEqual(['2026-12-10', '2026-12-12']);
    expect(groups[0].tasks.map((t) => t.id)).toEqual(['d1_high', 'd1_med']);
    expect(groups[1].tasks.map((t) => t.id)).toEqual(['d2_high', 'd2_low']);
  });
});
