import { useEffect, useMemo, useRef, useState } from 'react';
import { DateKey, Priority, Task } from '../types/todo';
import { PRIORITY_LEVELS, groupTasksByPriority } from '../utils/ordering';
import { TaskCard } from './TaskCard';

export interface TaskDisplayEntry {
  task: Task;
  projectedLabel?: string;
}

interface PriorityTaskGroupsProps {
  entries: TaskDisplayEntry[];
  todayKey: DateKey;
  onComplete: (task: Task) => void;
  onEdit: (task: Task) => void;
  onRescheduleToday?: (task: Task) => void;
  onReorderPriority: (priority: Priority, orderedIds: string[]) => void;
  hideDateChip?: boolean;
  allowDrag?: boolean;
}

interface ActiveDrag {
  priority: Priority;
  draggingId: string;
  grabOffsetInCard: number;
  draggedHeight: number;
  targetTopInContainer: number;
  previewIds: string[];
  initialIds: string[];
}

export function PriorityTaskGroups({
  entries,
  todayKey,
  onComplete,
  onEdit,
  onRescheduleToday,
  onReorderPriority,
  hideDateChip = false,
  allowDrag = true,
}: PriorityTaskGroupsProps) {
  const [activeDrag, setActiveDrag] = useState<ActiveDrag | null>(null);
  const dragRef = useRef<ActiveDrag | null>(null);
  const containerRefs = useRef<Record<Priority, HTMLDivElement | null>>({
    high: null,
    medium: null,
    low: null,
  });
  const cardRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  const entryById = useMemo(() => {
    const map = new Map<string, TaskDisplayEntry>();
    for (const entry of entries) {
      map.set(entry.task.id, entry);
    }
    return map;
  }, [entries]);

  const groupedTasks = useMemo(
    () => groupTasksByPriority(entries.map((e) => e.task)),
    [entries]
  );

  useEffect(() => {
    if (!activeDrag) return;

    const handlePointerMove = (e: PointerEvent) => {
      const current = dragRef.current;
      if (!current) return;

      const containerEl = containerRefs.current[current.priority];
      if (!containerEl) return;

      const containerRect = containerEl.getBoundingClientRect();
      const targetTopInContainer =
        e.clientY - containerRect.top - current.grabOffsetInCard;
      const targetCenterInContainer =
        targetTopInContainer + current.draggedHeight / 2;

      const ids = [...current.previewIds];
      const currentIndex = ids.indexOf(current.draggingId);
      if (currentIndex === -1) return;

      let nextIndex = currentIndex;
      for (let i = 0; i < ids.length; i++) {
        if (i === currentIndex) continue;
        const siblingEl = cardRefs.current.get(ids[i]);
        if (!siblingEl) continue;

        const siblingMid = siblingEl.offsetTop + siblingEl.offsetHeight / 2;
        if (i < currentIndex && targetCenterInContainer < siblingMid - 4) {
          nextIndex = i;
          break;
        }
        if (i > currentIndex && targetCenterInContainer > siblingMid + 4) {
          nextIndex = i;
        }
      }

      if (nextIndex !== currentIndex) {
        const [moved] = ids.splice(currentIndex, 1);
        ids.splice(nextIndex, 0, moved);
      }

      const updated: ActiveDrag = {
        ...current,
        targetTopInContainer,
        previewIds: ids,
      };
      dragRef.current = updated;
      setActiveDrag(updated);
    };

    const finishDrag = () => {
      const current = dragRef.current;
      dragRef.current = null;
      setActiveDrag(null);
      if (!current) return;

      const changed = current.previewIds.some(
        (id, idx) => id !== current.initialIds[idx]
      );
      if (changed) {
        onReorderPriority(current.priority, current.previewIds);
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', finishDrag);
    window.addEventListener('pointercancel', finishDrag);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', finishDrag);
      window.removeEventListener('pointercancel', finishDrag);
    };
  }, [activeDrag !== null, onReorderPriority]);

  const startDrag = (
    priority: Priority,
    taskId: string,
    groupIds: string[],
    e: React.PointerEvent<HTMLButtonElement>
  ) => {
    if (groupIds.length < 2) return;
    e.preventDefault();
    e.stopPropagation();

    const cardEl = cardRefs.current.get(taskId);
    const containerEl = containerRefs.current[priority];
    if (!cardEl || !containerEl) return;

    const cardRect = cardEl.getBoundingClientRect();
    const containerRect = containerEl.getBoundingClientRect();
    const grabOffsetInCard = e.clientY - cardRect.top;

    const initial: ActiveDrag = {
      priority,
      draggingId: taskId,
      grabOffsetInCard,
      draggedHeight: cardRect.height,
      targetTopInContainer: e.clientY - containerRect.top - grabOffsetInCard,
      previewIds: groupIds,
      initialIds: groupIds,
    };

    dragRef.current = initial;
    setActiveDrag(initial);
  };

  const handleKeyReorder = (
    priority: Priority,
    taskId: string,
    groupIds: string[],
    e: React.KeyboardEvent<HTMLButtonElement>
  ) => {
    if (groupIds.length < 2) return;
    const idx = groupIds.indexOf(taskId);
    if (idx === -1) return;

    if (e.key === 'ArrowUp' && idx > 0) {
      e.preventDefault();
      const next = [...groupIds];
      [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
      onReorderPriority(priority, next);
    } else if (e.key === 'ArrowDown' && idx < groupIds.length - 1) {
      e.preventDefault();
      const next = [...groupIds];
      [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
      onReorderPriority(priority, next);
    }
  };

  return (
    <div className="priority-groups-stack">
      {PRIORITY_LEVELS.map(({ priority, label }) => {
        const baseTasks = groupedTasks[priority];
        if (baseTasks.length === 0) return null;

        const baseIds = baseTasks.map((t) => t.id);
        const orderedIds =
          activeDrag && activeDrag.priority === priority
            ? activeDrag.previewIds
            : baseIds;

        return (
          <div key={priority} className="priority-group">
            <div className="priority-group-header">
              <span className="priority-label">
                <span className={`priority-dot priority-${priority}`} />
                {label}
              </span>
              <span className={`priority-count-pill priority-${priority}`}>
                {orderedIds.length} {orderedIds.length === 1 ? 'task' : 'tasks'}
              </span>
            </div>

            <div
              className="priority-group-list"
              ref={(el) => {
                containerRefs.current[priority] = el;
              }}
            >
              {orderedIds.map((id) => {
                const entry = entryById.get(id);
                if (!entry) return null;
                const { task, projectedLabel } = entry;
                const isDraggingThis =
                  activeDrag?.priority === priority && activeDrag.draggingId === id;

                const cardEl = cardRefs.current.get(id);
                const translateY =
                  isDraggingThis && cardEl && activeDrag
                    ? activeDrag.targetTopInContainer - cardEl.offsetTop
                    : 0;

                return (
                  <div
                    key={id}
                    ref={(el) => {
                      if (el) cardRefs.current.set(id, el);
                      else cardRefs.current.delete(id);
                    }}
                    className={`draggable-card-slot ${
                      isDraggingThis ? 'is-active-drag' : ''
                    }`}
                    style={
                      isDraggingThis
                        ? {
                            transform: `translateY(${translateY}px) scale(1.02)`,
                            zIndex: 30,
                            position: 'relative',
                          }
                        : undefined
                    }
                  >
                    <TaskCard
                      task={task}
                      todayKey={todayKey}
                      onToggleComplete={onComplete}
                      onEdit={onEdit}
                      onRescheduleToday={onRescheduleToday}
                      hideDateChip={hideDateChip}
                      projectedLabel={projectedLabel}
                      showDragHandle={allowDrag && orderedIds.length > 1}
                      isDragging={isDraggingThis}
                      onDragHandlePointerDown={(e) =>
                        startDrag(priority, id, orderedIds, e)
                      }
                      onDragHandleKeyDown={(e) =>
                        handleKeyReorder(priority, id, orderedIds, e)
                      }
                    />
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
