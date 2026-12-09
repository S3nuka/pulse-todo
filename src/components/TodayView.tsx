import { useState } from 'react';
import {
  ArrowRight,
  Calendar,
  ChevronDown,
  Plus,
  Sun,
} from 'lucide-react';
import { DateKey, Priority, Task } from '../types/todo';
import {
  groupUpcomingTasksByDate,
  sortTasksByPriorityAndOrder,
} from '../utils/ordering';
import { diffDays, parseDateKey } from '../utils/recurrence';
import { PriorityTaskGroups } from './PriorityTaskGroups';
import { TaskCard } from './TaskCard';

interface TodayViewProps {
  tasks: Task[];
  todayKey: DateKey;
  onComplete: (task: Task) => void;
  onUndo: (task: Task) => void;
  onRescheduleToday: (task: Task) => void;
  onRescheduleAllOverdue: () => void;
  onReorderPriority: (priority: Priority, orderedIds: string[]) => void;
  onEdit: (task: Task) => void;
  onCreateNew: (date?: DateKey) => void;
}

function formatDateHeading(dateKey: DateKey, todayKey: DateKey): {
  title: string;
  subtitle: string;
} {
  const dt = parseDateKey(dateKey);
  const delta = diffDays(todayKey, dateKey);
  const shortDate = dt.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  if (delta === 0) {
    return { title: 'Today', subtitle: shortDate };
  }
  if (delta === 1) {
    return { title: 'Tomorrow', subtitle: shortDate };
  }
  const fullDate = dt.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });
  return { title: fullDate, subtitle: `in ${delta} days` };
}

export function TodayView({
  tasks,
  todayKey,
  onComplete,
  onUndo,
  onRescheduleToday,
  onRescheduleAllOverdue,
  onReorderPriority,
  onEdit,
  onCreateNew,
}: TodayViewProps) {
  const [completedOpen, setCompletedOpen] = useState(true);
  const [showOverdueList, setShowOverdueList] = useState(false);

  const overdueTasks = sortTasksByPriorityAndOrder(
    tasks.filter((t) => !t.completed && t.scheduledDate < todayKey)
  );

  const dueTodayTasks = sortTasksByPriorityAndOrder(
    tasks.filter((t) => !t.completed && t.scheduledDate === todayKey)
  );

  const upcomingDateGroups = groupUpcomingTasksByDate(tasks, todayKey);
  const upcomingTotalCount = upcomingDateGroups.reduce(
    (sum, group) => sum + group.tasks.length,
    0
  );

  const completedTodayTasks = sortTasksByPriorityAndOrder(
    tasks.filter((t) => {
      if (t.kind === 'one-time') {
        return t.completed && t.scheduledDate === todayKey;
      }
      return !!t.recurrence?.completedDates.includes(todayKey);
    })
  );

  const totalToday = dueTodayTasks.length + completedTodayTasks.length;
  const pct =
    totalToday === 0 ? 100 : Math.round((completedTodayTasks.length / totalToday) * 100);
  const remainingTodayTotal = dueTodayTasks.length + overdueTasks.length;
  const todayHeading = formatDateHeading(todayKey, todayKey);

  return (
    <>
      <div className="rhythm-card">
        <div className="rhythm-top">
          <div className="rhythm-title">
            <Sun size={17} color="var(--accent)" />
            <span>Daily Rhythm</span>
          </div>
          <span className="rhythm-badge">
            {totalToday === 0
              ? 'No tasks today'
              : `${completedTodayTasks.length} of ${totalToday} done today`}
          </span>
        </div>

        <div className="rhythm-track">
          <div className="rhythm-fill" style={{ width: `${totalToday === 0 ? 0 : pct}%` }} />
        </div>

        <div className="rhythm-chips">
          <span className="micro-chip">
            <span
              className="micro-dot"
              style={{
                background: remainingTodayTotal > 0 ? 'var(--warning)' : 'var(--accent)',
              }}
            />
            {remainingTodayTotal === 0 ? 'Today clear' : `${remainingTodayTotal} due today`}
          </span>
          {upcomingTotalCount > 0 && (
            <span className="micro-chip">
              <span className="micro-dot" style={{ background: 'var(--accent)' }} />
              {upcomingTotalCount} upcoming
            </span>
          )}
        </div>
      </div>

      {overdueTasks.length > 0 && (
        <div className="section-block">
          <div className="overdue-banner">
            <div
              className="overdue-banner-left"
              style={{ cursor: 'pointer' }}
              onClick={() => setShowOverdueList((v) => !v)}
            >
              <span className="overdue-banner-dot" />
              <div style={{ minWidth: 0 }}>
                <div className="overdue-banner-kicker">
                  {overdueTasks.length} Overdue · {showOverdueList ? 'Hide' : 'Tap to view'}
                </div>
                <div className="overdue-banner-preview">{overdueTasks[0].title}</div>
              </div>
            </div>
            <button
              type="button"
              className="overdue-move-btn"
              onClick={onRescheduleAllOverdue}
            >
              <ArrowRight size={13} />
              Move to today
            </button>
          </div>

          {showOverdueList && (
            <PriorityTaskGroups
              entries={overdueTasks.map((task) => ({ task }))}
              todayKey={todayKey}
              onComplete={onComplete}
              onRescheduleToday={onRescheduleToday}
              onReorderPriority={onReorderPriority}
              onEdit={onEdit}
            />
          )}
        </div>
      )}

      {/* Today section — always first */}
      <div className="section-block date-section-block">
        <div className="date-section-header">
          <div className="date-section-title-group">
            <span className="date-section-badge is-today">
              <Sun size={13} />
              {todayHeading.title}
            </span>
            <span className="date-section-sub">{todayHeading.subtitle}</span>
          </div>
          <span className="date-section-count">
            {dueTodayTasks.length} {dueTodayTasks.length === 1 ? 'task' : 'tasks'}
          </span>
        </div>

        {dueTodayTasks.length === 0 ? (
          <div className="empty-state" style={{ padding: '22px 16px' }}>
            <strong style={{ color: 'var(--text-primary)', fontSize: 14 }}>
              Nothing left for today
            </strong>
            <span style={{ fontSize: 12.5 }}>
              {upcomingTotalCount > 0
                ? 'Your upcoming tasks are listed right below.'
                : 'Tap + to add a task or repeating habit.'}
            </span>
            <button
              type="button"
              className="pill-btn active"
              onClick={() => onCreateNew(todayKey)}
            >
              <Plus size={14} /> Add task for today
            </button>
          </div>
        ) : (
          <PriorityTaskGroups
            entries={dueTodayTasks.map((task) => ({ task }))}
            todayKey={todayKey}
            onComplete={onComplete}
            onReorderPriority={onReorderPriority}
            onEdit={onEdit}
            hideDateChip
          />
        )}
      </div>

      {/* Upcoming dates in chronological order, broken down by date & priority */}
      {upcomingDateGroups.map(({ date, tasks: dateTasks }) => {
        const heading = formatDateHeading(date, todayKey);
        return (
          <div key={date} className="section-block date-section-block">
            <div className="date-section-header">
              <div className="date-section-title-group">
                <span className="date-section-badge">
                  <Calendar size={13} />
                  {heading.title}
                </span>
                <span className="date-section-sub">{heading.subtitle}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span className="date-section-count">
                  {dateTasks.length} {dateTasks.length === 1 ? 'task' : 'tasks'}
                </span>
                <button
                  type="button"
                  className="mini-add-date-btn"
                  aria-label={`Add task for ${heading.title}`}
                  title={`Add task for ${heading.title}`}
                  onClick={() => onCreateNew(date)}
                >
                  <Plus size={13} />
                </button>
              </div>
            </div>

            <PriorityTaskGroups
              entries={dateTasks.map((task) => ({ task }))}
              todayKey={todayKey}
              onComplete={onComplete}
              onReorderPriority={onReorderPriority}
              onEdit={onEdit}
              hideDateChip
            />
          </div>
        );
      })}

      {completedTodayTasks.length > 0 && (
        <div className="section-block">
          <button
            type="button"
            className="accordion-trigger"
            aria-expanded={completedOpen}
            onClick={() => setCompletedOpen((v) => !v)}
          >
            <span className="accordion-left">
              <ChevronDown
                size={18}
                className={`accordion-chevron ${completedOpen ? '' : 'collapsed'}`}
              />
              Completed today ({completedTodayTasks.length})
            </span>
            <span style={{ fontSize: 12, fontWeight: 500 }}>
              {completedOpen ? 'Hide' : 'Show'}
            </span>
          </button>

          {completedOpen &&
            completedTodayTasks.map((task) => (
              <TaskCard
                key={`done-${task.id}`}
                task={task}
                todayKey={todayKey}
                isCompletedView
                onToggleComplete={onUndo}
                onEdit={onEdit}
                hideDateChip
              />
            ))}
        </div>
      )}
    </>
  );
}
