import {
  CompletionRecord,
  DateKey,
  RecurrenceDuration,
  RecurrenceRule,
  Task,
} from '../types/todo';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function formatDateKey(date: Date): DateKey {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateKey(dateKey: DateKey): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d, 0, 0, 0, 0);
}

export function addDays(dateKey: DateKey, days: number): DateKey {
  const dt = parseDateKey(dateKey);
  dt.setDate(dt.getDate() + days);
  return formatDateKey(dt);
}

export function diffDays(fromKey: DateKey, toKey: DateKey): number {
  const from = parseDateKey(fromKey);
  const to = parseDateKey(toKey);
  // Use UTC dates to avoid DST 23h/25h rounding discrepancies
  const utcFrom = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
  const utcTo = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((utcTo - utcFrom) / MS_PER_DAY);
}

export function getEffectiveToday(dayOffset = 0, baseDate = new Date()): DateKey {
  const baseKey = formatDateKey(baseDate);
  return dayOffset === 0 ? baseKey : addDays(baseKey, dayOffset);
}

export function getIntervalInDays(rule: Pick<RecurrenceRule, 'intervalValue' | 'intervalUnit'>): number {
  const safeVal = Math.max(1, Math.floor(rule.intervalValue || 1));
  return rule.intervalUnit === 'weeks' ? safeVal * 7 : safeVal;
}

export function getSeriesEndDate(rule: RecurrenceRule): DateKey | null {
  if (rule.duration.type === 'until_date') {
    return rule.duration.endDate;
  }
  if (rule.duration.type === 'days') {
    const safeDays = Math.max(1, Math.floor(rule.duration.totalDays));
    return addDays(rule.startDate, safeDays - 1);
  }
  return null;
}

export function isBeyondSeriesLimit(
  candidateDate: DateKey,
  rule: RecurrenceRule,
  completedCountAfterAction: number
): boolean {
  if (rule.duration.type === 'occurrences') {
    return completedCountAfterAction >= Math.max(1, rule.duration.maxOccurrences);
  }
  const endDate = getSeriesEndDate(rule);
  if (endDate && candidateDate > endDate) {
    return true;
  }
  return false;
}

/**
 * Computes the next scheduled due date for a recurring task when completed or skipped on `actionDate`.
 * Returns `null` if the recurring series has reached its configured duration limit.
 */
export function computeNextDueDate(
  rule: RecurrenceRule,
  currentDueDate: DateKey,
  actionDate: DateKey,
  kind: 'complete' | 'skip'
): DateKey | null {
  const intervalDays = getIntervalInDays(rule);
  const nextCompletedCount =
    kind === 'complete' ? rule.completedDates.length + 1 : rule.completedDates.length;

  if (
    kind === 'complete' &&
    rule.duration.type === 'occurrences' &&
    nextCompletedCount >= Math.max(1, rule.duration.maxOccurrences)
  ) {
    return null;
  }

  let nextDate: DateKey;

  if (rule.mode === 'after_completion') {
    // Next occurrence is N days after the date the user actually completed/skipped it
    const anchor = actionDate > currentDueDate ? actionDate : currentDueDate;
    nextDate = addDays(anchor, intervalDays);
  } else {
    // Fixed calendar schedule anchored to startDate
    // Advance at least past both currentDueDate and actionDate so overdue tasks snap to next valid slot
    const targetFloor = actionDate > currentDueDate ? actionDate : currentDueDate;
    const daysSinceStart = diffDays(rule.startDate, targetFloor);
    if (daysSinceStart < 0) {
      nextDate = rule.startDate;
    } else {
      const nextStepIndex = Math.floor(daysSinceStart / intervalDays) + 1;
      nextDate = addDays(rule.startDate, nextStepIndex * intervalDays);
    }
  }

  if (isBeyondSeriesLimit(nextDate, rule, nextCompletedCount)) {
    return null;
  }

  return nextDate;
}

export function completeTaskForDate(
  task: Task,
  actionDate: DateKey,
  nowIso = new Date().toISOString()
): Task {
  if (task.kind === 'one-time' || !task.recurrence) {
    return {
      ...task,
      completed: true,
      completedAt: nowIso,
    };
  }

  const rule = task.recurrence;
  const alreadyCompletedOnDate = rule.completedDates.includes(actionDate);
  if (alreadyCompletedOnDate) {
    return task;
  }

  const record: CompletionRecord = {
    completedOn: actionDate,
    dueDateBeforeCompletion: task.scheduledDate,
    timestamp: nowIso,
  };

  const nextDue = computeNextDueDate(rule, task.scheduledDate, actionDate, 'complete');
  const updatedRule: RecurrenceRule = {
    ...rule,
    completedDates: [...rule.completedDates, actionDate].sort(),
    history: [...rule.history, record],
  };

  if (!nextDue) {
    return {
      ...task,
      completed: true,
      completedAt: nowIso,
      recurrence: updatedRule,
    };
  }

  return {
    ...task,
    scheduledDate: nextDue,
    completed: false,
    recurrence: updatedRule,
  };
}

export function skipRecurringOccurrence(task: Task, actionDate: DateKey): Task {
  if (task.kind !== 'recurring' || !task.recurrence || task.completed) {
    return task;
  }
  const rule = task.recurrence;
  const nextDue = computeNextDueDate(rule, task.scheduledDate, actionDate, 'skip');
  const updatedSkipped = rule.skippedDates.includes(actionDate)
    ? rule.skippedDates
    : [...rule.skippedDates, actionDate].sort();

  const updatedRule: RecurrenceRule = {
    ...rule,
    skippedDates: updatedSkipped,
  };

  if (!nextDue) {
    return {
      ...task,
      completed: true,
      recurrence: updatedRule,
    };
  }

  return {
    ...task,
    scheduledDate: nextDue,
    recurrence: updatedRule,
  };
}

export function undoTaskCompletion(task: Task, completedOnDate?: DateKey): Task {
  if (task.kind === 'one-time' || !task.recurrence) {
    return {
      ...task,
      completed: false,
      completedAt: undefined,
    };
  }

  const rule = task.recurrence;
  if (rule.history.length === 0) {
    return { ...task, completed: false, completedAt: undefined };
  }

  let targetIdx = rule.history.length - 1;
  if (completedOnDate) {
    const foundIdx = [...rule.history]
      .reverse()
      .findIndex((item) => item.completedOn === completedOnDate);
    if (foundIdx === -1) {
      return task;
    }
    targetIdx = rule.history.length - 1 - foundIdx;
  }

  const targetRecord = rule.history[targetIdx];
  const nextHistory = rule.history.filter((_, idx) => idx !== targetIdx);
  const nextCompletedDates = rule.completedDates.filter(
    (d) => d !== targetRecord.completedOn
  );

  return {
    ...task,
    completed: false,
    completedAt: undefined,
    scheduledDate: targetRecord.dueDateBeforeCompletion,
    recurrence: {
      ...rule,
      completedDates: nextCompletedDates,
      history: nextHistory,
    },
  };
}

/**
 * Generates projected due dates for a task within [rangeStart, rangeEnd] (inclusive)
 * for calendar & upcoming schedule views.
 */
export function projectOccurrencesInRange(
  task: Task,
  rangeStart: DateKey,
  rangeEnd: DateKey
): DateKey[] {
  if (task.completed) {
    return [];
  }

  if (task.kind === 'one-time' || !task.recurrence) {
    return task.scheduledDate >= rangeStart && task.scheduledDate <= rangeEnd
      ? [task.scheduledDate]
      : [];
  }

  const rule = task.recurrence;
  const intervalDays = getIntervalInDays(rule);
  const results: DateKey[] = [];
  let cursor = task.scheduledDate;
  let projectedCompleted = rule.completedDates.length;

  // Guard against infinite loops
  for (let i = 0; i < 365; i++) {
    if (cursor > rangeEnd) break;

    if (
      rule.duration.type === 'occurrences' &&
      projectedCompleted >= Math.max(1, rule.duration.maxOccurrences)
    ) {
      break;
    }

    const endDate = getSeriesEndDate(rule);
    if (endDate && cursor > endDate) {
      break;
    }

    if (cursor >= rangeStart) {
      results.push(cursor);
    }

    projectedCompleted += 1;
    cursor = addDays(cursor, intervalDays);
  }

  return results;
}

export function formatRecurrenceShort(rule: RecurrenceRule): string {
  if (rule.intervalValue === 1 && rule.intervalUnit === 'days') return 'Daily';
  if (rule.intervalValue === 1 && rule.intervalUnit === 'weeks') return 'Weekly';
  const unitLabel =
    rule.intervalValue === 1
      ? rule.intervalUnit === 'days'
        ? 'day'
        : 'week'
      : rule.intervalUnit;
  return `Every ${rule.intervalValue} ${unitLabel}`;
}

export function formatRecurrenceSummary(rule: RecurrenceRule): string {
  const unitLabel =
    rule.intervalValue === 1
      ? rule.intervalUnit === 'days'
        ? 'day'
        : 'week'
      : rule.intervalUnit;

  const cadence =
    rule.intervalValue === 1 && rule.intervalUnit === 'days'
      ? 'Daily'
      : rule.intervalValue === 1 && rule.intervalUnit === 'weeks'
        ? 'Weekly'
        : `Every ${rule.intervalValue} ${unitLabel}`;

  const modeLabel = rule.mode === 'after_completion' ? 'after completion' : 'fixed';
  const durationLabel = formatDurationLabel(rule.duration);

  return durationLabel ? `${cadence} (${modeLabel}) · ${durationLabel}` : `${cadence} (${modeLabel})`;
}

export function formatDurationLabel(duration: RecurrenceDuration): string {
  switch (duration.type) {
    case 'forever':
      return '';
    case 'occurrences':
      return `${duration.maxOccurrences}x total`;
    case 'days':
      return `for ${duration.totalDays} days`;
    case 'until_date':
      return `until ${formatHumanDateShort(duration.endDate)}`;
  }
}

export function formatHumanDateShort(dateKey: DateKey): string {
  const dt = parseDateKey(dateKey);
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatHumanDateFull(dateKey: DateKey, todayKey: DateKey): string {
  const delta = diffDays(todayKey, dateKey);
  if (delta === 0) return 'Today';
  if (delta === 1) return 'Tomorrow';
  if (delta === -1) return 'Yesterday';
  if (delta < -1) return `${Math.abs(delta)} days overdue`;

  const dt = parseDateKey(dateKey);
  return dt.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function formatTime12h(time24?: string): string {
  if (!time24) return '';
  const [hh, mm] = time24.split(':').map(Number);
  if (Number.isNaN(hh) || Number.isNaN(mm)) return time24;
  const suffix = hh >= 12 ? 'PM' : 'AM';
  const hour12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${hour12}:${String(mm).padStart(2, '0')} ${suffix}`;
}
