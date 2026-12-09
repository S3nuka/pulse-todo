import { useMemo, useState } from 'react';
import { ListTodo, Search, X } from 'lucide-react';
import { DateKey, Priority, Task } from '../types/todo';
import { sortTasksByPriorityAndOrder } from '../utils/ordering';
import { PriorityTaskGroups } from './PriorityTaskGroups';
import { TaskCard } from './TaskCard';

type FilterKind = 'all' | 'recurring' | 'one-time' | 'completed';

interface TasksViewProps {
  tasks: Task[];
  todayKey: DateKey;
  onComplete: (task: Task) => void;
  onUndo: (task: Task) => void;
  onReorderPriority: (priority: Priority, orderedIds: string[]) => void;
  onEdit: (task: Task) => void;
}

export function TasksView({
  tasks,
  todayKey,
  onComplete,
  onUndo,
  onReorderPriority,
  onEdit,
}: TasksViewProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FilterKind>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = tasks
      .filter((t) => {
        if (filter === 'completed') return t.completed;
        if (filter === 'recurring') return !t.completed && t.kind === 'recurring';
        if (filter === 'one-time') return !t.completed && t.kind === 'one-time';
        return !t.completed;
      })
      .filter((t) => {
        if (!q) return true;
        return (
          t.title.toLowerCase().includes(q) ||
          t.notes.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q)
        );
      });

    return sortTasksByPriorityAndOrder(list);
  }, [tasks, filter, query]);

  return (
    <>
      <div className="search-box">
        <Search size={16} color="var(--text-muted)" />
        <input
          placeholder="Search tasks, notes, or groups..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoFocus
        />
        {query && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => setQuery('')}
            style={{
              border: 'none',
              background: 'transparent',
              color: 'var(--text-muted)',
              display: 'inline-flex',
              padding: 2,
              cursor: 'pointer',
            }}
          >
            <X size={15} />
          </button>
        )}
      </div>

      <div className="chip-row">
        {(
          [
            { id: 'all', label: `All (${tasks.filter((t) => !t.completed).length})` },
            {
              id: 'recurring',
              label: `Repeating (${tasks.filter((t) => !t.completed && t.kind === 'recurring').length})`,
            },
            {
              id: 'one-time',
              label: `One-time (${tasks.filter((t) => !t.completed && t.kind === 'one-time').length})`,
            },
            {
              id: 'completed',
              label: `Done (${tasks.filter((t) => t.completed).length})`,
            },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`pill-btn ${filter === tab.id ? 'active' : ''}`}
            onClick={() => setFilter(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="section-block">
        {filtered.length === 0 ? (
          <div className="empty-state">
            <ListTodo size={26} color="var(--text-muted)" />
            <span>No tasks here yet.</span>
          </div>
        ) : filter === 'completed' ? (
          filtered.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              todayKey={todayKey}
              isCompletedView
              onToggleComplete={onUndo}
              onEdit={onEdit}
            />
          ))
        ) : (
          <PriorityTaskGroups
            entries={filtered.map((task) => ({ task }))}
            todayKey={todayKey}
            onComplete={onComplete}
            onReorderPriority={onReorderPriority}
            onEdit={onEdit}
          />
        )}
      </div>
    </>
  );
}
