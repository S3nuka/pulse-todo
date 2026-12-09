import { useMemo, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, Clock } from 'lucide-react';
import { DateKey, Priority, Task } from '../types/todo';
import { PRIORITY_RANK } from '../utils/ordering';
import {
  addDays,
  formatHumanDateFull,
  formatTime12h,
  parseDateKey,
  projectOccurrencesInRange,
} from '../utils/recurrence';
import { PriorityTaskGroups } from './PriorityTaskGroups';

interface ScheduleViewProps {
  tasks: Task[];
  todayKey: DateKey;
  onComplete: (task: Task) => void;
  onReorderPriority: (priority: Priority, orderedIds: string[]) => void;
  onEdit: (task: Task) => void;
  onScheduleOnDate: (date: DateKey) => void;
}

export function ScheduleView({
  tasks,
  todayKey,
  onComplete,
  onReorderPriority,
  onEdit,
  onScheduleOnDate,
}: ScheduleViewProps) {
  const [selectedDate, setSelectedDate] = useState<DateKey>(todayKey);
  const [weekStart, setWeekStart] = useState<DateKey>(todayKey);

  const weekDays = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)),
    [weekStart]
  );

  const horizonEnd = addDays(todayKey, 20);
  const projectionStart = weekStart < todayKey ? weekStart : todayKey;

  const tasksByDate = useMemo(() => {
    const map = new Map<DateKey, Array<{ task: Task; isProjected: boolean }>>();
    for (const task of tasks) {
      if (task.completed) continue;
      const dates = projectOccurrencesInRange(task, projectionStart, horizonEnd);
      for (const d of dates) {
        const list = map.get(d) ?? [];
        list.push({ task, isProjected: d !== task.scheduledDate });
        map.set(d, list);
      }
    }
    for (const [, list] of map) {
      list.sort((a, b) => {
        const pDiff = PRIORITY_RANK[a.task.priority] - PRIORITY_RANK[b.task.priority];
        if (pDiff !== 0) return pDiff;
        const oA = a.task.sortOrder ?? Number.MAX_SAFE_INTEGER;
        const oB = b.task.sortOrder ?? Number.MAX_SAFE_INTEGER;
        if (oA !== oB) return oA - oB;
        return a.task.createdAt.localeCompare(b.task.createdAt);
      });
    }
    return map;
  }, [tasks, projectionStart, horizonEnd]);

  const selectedEntries = tasksByDate.get(selectedDate) ?? [];

  const upcomingDates = useMemo(() => {
    const out: DateKey[] = [];
    for (let i = 0; i <= 14; i++) {
      const d = addDays(todayKey, i);
      if (d !== selectedDate && (tasksByDate.get(d)?.length ?? 0) > 0) {
        out.push(d);
      }
    }
    return out;
  }, [todayKey, selectedDate, tasksByDate]);

  return (
    <>
      <div className="section-block">
        <div className="section-header">
          <span className="section-title">
            {parseDateKey(weekStart).toLocaleDateString('en-US', {
              month: 'long',
              year: 'numeric',
            })}
          </span>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <button
              type="button"
              className="pill-btn"
              onClick={() => {
                setWeekStart(todayKey);
                setSelectedDate(todayKey);
              }}
            >
              Today
            </button>
            <button
              type="button"
              className="icon-btn"
              style={{ width: 32, height: 32 }}
              aria-label="Previous week"
              onClick={() => setWeekStart(addDays(weekStart, -7))}
            >
              <ChevronLeft size={15} />
            </button>
            <button
              type="button"
              className="icon-btn"
              style={{ width: 32, height: 32 }}
              aria-label="Next week"
              onClick={() => setWeekStart(addDays(weekStart, 7))}
            >
              <ChevronRight size={15} />
            </button>
          </div>
        </div>

        <div className="week-strip">
          {weekDays.map((d) => {
            const dt = parseDateKey(d);
            const hasItems = (tasksByDate.get(d)?.length ?? 0) > 0;
            const isToday = d === todayKey;
            return (
              <button
                key={d}
                type="button"
                className={`day-pill ${selectedDate === d ? 'selected' : ''}`}
                onClick={() => setSelectedDate(d)}
              >
                <span className="day-pill-name">
                  {isToday ? 'Today' : dt.toLocaleDateString('en-US', { weekday: 'short' })}
                </span>
                <span className="day-pill-num">{dt.getDate()}</span>
                {hasItems && <span className="day-dot" />}
              </button>
            );
          })}
        </div>

        <div className="focus-action-card">
          <div className="focus-action-info">
            <span className="focus-icon-badge">
              <Calendar size={17} />
            </span>
            <div>
              <div style={{ fontSize: 14, fontWeight: 600 }}>
                {formatHumanDateFull(selectedDate, todayKey)}
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                {selectedEntries.length === 0
                  ? 'Open day'
                  : `${selectedEntries.length} planned`}
              </div>
            </div>
          </div>

          <button
            type="button"
            className="pill-btn active"
            onClick={() => onScheduleOnDate(selectedDate)}
          >
            <Clock size={13} /> Schedule here
          </button>
        </div>

        <input
          type="date"
          className="text-input"
          value={selectedDate}
          onChange={(e) => {
            if (!e.target.value) return;
            setSelectedDate(e.target.value);
            setWeekStart(e.target.value);
          }}
          aria-label="Jump to date"
        />
      </div>

      <div className="section-block">
        {selectedEntries.length === 0 ? (
          <div className="empty-state" style={{ padding: '28px 16px' }}>
            <span>Nothing scheduled for {formatHumanDateFull(selectedDate, todayKey)}.</span>
          </div>
        ) : (
          <PriorityTaskGroups
            entries={selectedEntries.map(({ task, isProjected }) => ({
              task,
              projectedLabel: isProjected
                ? formatHumanDateFull(selectedDate, todayKey)
                : undefined,
            }))}
            todayKey={todayKey}
            onComplete={onComplete}
            onReorderPriority={onReorderPriority}
            onEdit={onEdit}
            hideDateChip
          />
        )}
      </div>

      {upcomingDates.length > 0 && (
        <div className="section-block">
          <div className="section-header">
            <span className="section-title">Coming up</span>
          </div>
          <div className="timeline-list">
            {upcomingDates.map((d) => {
              const entries = tasksByDate.get(d) ?? [];
              return (
                <div key={d} className="timeline-day">
                  <span className="timeline-node" />
                  <div className="timeline-date-row">
                    <span>{formatHumanDateFull(d, todayKey)}</span>
                    <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      {entries.length} {entries.length === 1 ? 'task' : 'tasks'}
                    </span>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {entries.map(({ task }) => (
                      <button
                        key={`tl-${d}-${task.id}`}
                        type="button"
                        className="pill-btn"
                        style={{ padding: '5px 11px' }}
                        onClick={() => onEdit(task)}
                      >
                        <span className={`priority-dot priority-${task.priority}`} />
                        <span>{task.title}</span>
                        {task.scheduledTime && (
                          <span style={{ opacity: 0.7, fontSize: 11 }}>
                            {formatTime12h(task.scheduledTime)}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
}
