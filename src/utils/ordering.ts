import { DateKey, Priority, Task } from '../types/todo';

export const PRIORITY_LEVELS: Array<{
  priority: Priority;
  label: string;
}> = [
  { priority: 'high', label: 'High priority' },
  { priority: 'medium', label: 'Medium priority' },
  { priority: 'low', label: 'Low priority' },
];

export const PRIORITY_RANK: Record<Priority, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

function compareWithinSamePriority(a: Task, b: Task): number {
  const orderA = a.sortOrder ?? Number.MAX_SAFE_INTEGER;
  const orderB = b.sortOrder ?? Number.MAX_SAFE_INTEGER;
  if (orderA !== orderB) return orderA - orderB;

  const createdCmp = a.createdAt.localeCompare(b.createdAt);
  if (createdCmp !== 0) return createdCmp;

  return a.id.localeCompare(b.id);
}

export function sortTasksByPriorityAndOrder(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => {
    const rankDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
    if (rankDiff !== 0) return rankDiff;
    return compareWithinSamePriority(a, b);
  });
}

export function groupTasksByPriority(tasks: Task[]): Record<Priority, Task[]> {
  const sorted = sortTasksByPriorityAndOrder(tasks);
  return {
    high: sorted.filter((t) => t.priority === 'high'),
    medium: sorted.filter((t) => t.priority === 'medium'),
    low: sorted.filter((t) => t.priority === 'low'),
  };
}

/**
 * Reorders a visible subset of tasks within a given priority level while keeping
 * any non-visible tasks in that same priority level at their relative slots.
 */
export function reorderSubsetWithinPriority(
  allTasks: Task[],
  priority: Priority,
  newOrderedIds: string[]
): Task[] {
  const samePrioritySorted = sortTasksByPriorityAndOrder(
    allTasks.filter((t) => t.priority === priority)
  );

  // Normalize sortOrder to 0..N-1 for this priority level first
  const normalizedSlots = new Map<string, number>();
  samePrioritySorted.forEach((task, idx) => {
    normalizedSlots.set(task.id, idx);
  });

  // Collect the exact slot indices currently occupied by the reordered subset
  const subsetSet = new Set(newOrderedIds);
  const subsetSlots = samePrioritySorted
    .filter((t) => subsetSet.has(t.id))
    .map((t) => normalizedSlots.get(t.id)!)
    .sort((a, b) => a - b);

  // Reassign those slots in the new user-chosen order
  const finalOrderById = new Map<string, number>(normalizedSlots);
  newOrderedIds.forEach((id, idx) => {
    if (idx < subsetSlots.length) {
      finalOrderById.set(id, subsetSlots[idx]);
    }
  });

  return allTasks.map((task) =>
    task.priority === priority && finalOrderById.has(task.id)
      ? { ...task, sortOrder: finalOrderById.get(task.id) }
      : task
  );
}

export function getNextSortOrderForPriority(tasks: Task[], priority: Priority): number {
  const samePriority = tasks.filter((t) => t.priority === priority);
  if (samePriority.length === 0) return 0;
  const maxOrder = samePriority.reduce(
    (max, t, idx) => Math.max(max, t.sortOrder ?? idx),
    -1
  );
  return maxOrder + 1;
}

export interface UpcomingDateGroup {
  date: DateKey;
  tasks: Task[];
}

/**
 * Groups active tasks scheduled after `todayKey` chronologically by date,
 * with each date's tasks sorted by priority level and custom order.
 */
export function groupUpcomingTasksByDate(
  tasks: Task[],
  todayKey: DateKey
): UpcomingDateGroup[] {
  const byDate = new Map<DateKey, Task[]>();
  for (const task of tasks) {
    if (task.completed || task.scheduledDate <= todayKey) continue;
    const list = byDate.get(task.scheduledDate) ?? [];
    list.push(task);
    byDate.set(task.scheduledDate, list);
  }

  return [...byDate.keys()]
    .sort((a, b) => a.localeCompare(b))
    .map((date) => ({
      date,
      tasks: sortTasksByPriorityAndOrder(byDate.get(date)!),
    }));
}
