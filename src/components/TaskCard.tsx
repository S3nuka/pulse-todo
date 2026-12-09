import { Check, Clock, GripVertical, Repeat } from 'lucide-react';
import { DateKey, Task } from '../types/todo';
import {
  formatHumanDateFull,
  formatRecurrenceShort,
  formatTime12h,
} from '../utils/recurrence';

interface TaskCardProps {
  task: Task;
  todayKey: DateKey;
  isCompletedView?: boolean;
  onToggleComplete: (task: Task) => void;
  onEdit: (task: Task) => void;
  onRescheduleToday?: (task: Task) => void;
  hideDateChip?: boolean;
  projectedLabel?: string;
  showDragHandle?: boolean;
  isDragging?: boolean;
  onDragHandlePointerDown?: (e: React.PointerEvent<HTMLButtonElement>) => void;
  onDragHandleKeyDown?: (e: React.KeyboardEvent<HTMLButtonElement>) => void;
}

export function TaskCard({
  task,
  todayKey,
  isCompletedView = false,
  onToggleComplete,
  onEdit,
  onRescheduleToday,
  hideDateChip = false,
  projectedLabel,
  showDragHandle = false,
  isDragging = false,
  onDragHandlePointerDown,
  onDragHandleKeyDown,
}: TaskCardProps) {
  const isOverdue = !isCompletedView && !task.completed && task.scheduledDate < todayKey;
  const isRecurring = task.kind === 'recurring' && !!task.recurrence;

  const hasMeta =
    !hideDateChip || !!task.scheduledTime || (isRecurring && !!task.recurrence);

  return (
    <div
      className={`task-card ${isCompletedView || task.completed ? 'is-completed' : ''} ${
        isOverdue ? 'is-overdue' : ''
      } ${isDragging ? 'is-dragging' : ''}`}
    >
      <button
        type="button"
        aria-label={isCompletedView ? `Undo ${task.title}` : `Complete ${task.title}`}
        className={`check-btn priority-${task.priority} ${
          isCompletedView || task.completed ? 'checked' : ''
        }`}
        onClick={() => onToggleComplete(task)}
      >
        <Check size={13} strokeWidth={3} />
      </button>

      <div className="task-body" onClick={() => onEdit(task)}>
        <div className="task-title">{task.title}</div>
        {task.notes && <div className="task-notes">{task.notes}</div>}

        {hasMeta && (
          <div className="task-meta-row">
            {!hideDateChip && (
              <span className={`meta-pill ${isOverdue ? 'overdue' : ''}`}>
                {projectedLabel ?? formatHumanDateFull(task.scheduledDate, todayKey)}
              </span>
            )}

            {task.scheduledTime && (
              <span className="meta-pill">
                <Clock size={11} />
                {formatTime12h(task.scheduledTime)}
              </span>
            )}

            {isRecurring && task.recurrence && (
              <span className="meta-pill repeat">
                <Repeat size={11} />
                {formatRecurrenceShort(task.recurrence)}
              </span>
            )}
          </div>
        )}
      </div>

      {(showDragHandle || (isOverdue && onRescheduleToday)) && (
        <div className="task-right-actions">
          {!isCompletedView && !task.completed && isOverdue && onRescheduleToday && (
            <button
              type="button"
              className="mini-action-btn"
              onClick={() => onRescheduleToday(task)}
            >
              Today
            </button>
          )}
          {showDragHandle && (
            <button
              type="button"
              className="drag-handle-btn"
              aria-label={`Reorder ${task.title} within ${task.priority} priority`}
              onPointerDown={onDragHandlePointerDown}
              onKeyDown={onDragHandleKeyDown}
            >
              <GripVertical size={17} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
