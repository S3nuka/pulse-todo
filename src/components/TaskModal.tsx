import { useState } from 'react';
import { SkipForward, Trash2, X } from 'lucide-react';
import {
  DateKey,
  IntervalUnit,
  Priority,
  RecurrenceDuration,
  RecurrenceMode,
  Task,
  TaskKind,
} from '../types/todo';
import {
  addDays,
  formatHumanDateFull,
  formatRecurrenceSummary,
} from '../utils/recurrence';
import { DEFAULT_CATEGORIES } from '../utils/storage';

interface TaskModalProps {
  todayKey: DateKey;
  initialTask?: Task | null;
  defaultDate?: DateKey;
  onClose: () => void;
  onSave: (task: Task) => void;
  onDelete?: (taskId: string) => void;
  onSkip?: (task: Task) => void;
}

export function TaskModal({
  todayKey,
  initialTask,
  defaultDate,
  onClose,
  onSave,
  onDelete,
  onSkip,
}: TaskModalProps) {
  const isEditing = !!initialTask;

  const [title, setTitle] = useState(initialTask?.title ?? '');
  const [notes, setNotes] = useState(initialTask?.notes ?? '');
  const [kind, setKind] = useState<TaskKind>(initialTask?.kind ?? 'one-time');
  const [priority, setPriority] = useState<Priority>(initialTask?.priority ?? 'medium');
  const [category, setCategory] = useState(initialTask?.category ?? 'Personal');
  const [scheduledDate, setScheduledDate] = useState<DateKey>(
    initialTask?.scheduledDate ?? defaultDate ?? todayKey
  );
  const [scheduledTime, setScheduledTime] = useState(initialTask?.scheduledTime ?? '');

  const [intervalValue, setIntervalValue] = useState<number>(
    initialTask?.recurrence?.intervalValue ?? 1
  );
  const [intervalUnit, setIntervalUnit] = useState<IntervalUnit>(
    initialTask?.recurrence?.intervalUnit ?? 'days'
  );
  const [mode, setMode] = useState<RecurrenceMode>(
    initialTask?.recurrence?.mode ?? 'fixed'
  );
  const [durationType, setDurationType] = useState<RecurrenceDuration['type']>(
    initialTask?.recurrence?.duration.type ?? 'forever'
  );
  const [durationDays, setDurationDays] = useState<number>(
    initialTask?.recurrence?.duration.type === 'days'
      ? initialTask.recurrence.duration.totalDays
      : 30
  );
  const [durationOccurrences, setDurationOccurrences] = useState<number>(
    initialTask?.recurrence?.duration.type === 'occurrences'
      ? initialTask.recurrence.duration.maxOccurrences
      : 10
  );
  const [durationEndDate, setDurationEndDate] = useState<DateKey>(
    initialTask?.recurrence?.duration.type === 'until_date'
      ? initialTask.recurrence.duration.endDate
      : addDays(scheduledDate, 14)
  );

  const buildDuration = (): RecurrenceDuration => {
    switch (durationType) {
      case 'days':
        return { type: 'days', totalDays: Math.max(1, durationDays || 1) };
      case 'occurrences':
        return { type: 'occurrences', maxOccurrences: Math.max(1, durationOccurrences || 1) };
      case 'until_date':
        return { type: 'until_date', endDate: durationEndDate || addDays(scheduledDate, 7) };
      default:
        return { type: 'forever' };
    }
  };

  const previewRule = {
    intervalValue: Math.max(1, intervalValue || 1),
    intervalUnit,
    mode,
    startDate: initialTask?.recurrence?.startDate ?? scheduledDate,
    duration: buildDuration(),
    completedDates: initialTask?.recurrence?.completedDates ?? [],
    skippedDates: initialTask?.recurrence?.skippedDates ?? [],
    history: initialTask?.recurrence?.history ?? [],
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;

    const nowIso = new Date().toISOString();
    const id = initialTask?.id ?? `task-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    const nextTask: Task = {
      id,
      title: trimmed,
      notes: notes.trim(),
      kind,
      priority,
      category,
      scheduledDate,
      scheduledTime: scheduledTime || undefined,
      completed: kind === 'one-time' ? initialTask?.completed ?? false : false,
      completedAt: kind === 'one-time' ? initialTask?.completedAt : undefined,
      createdAt: initialTask?.createdAt ?? nowIso,
      recurrence:
        kind === 'recurring'
          ? {
              ...previewRule,
              startDate:
                initialTask?.kind === 'recurring' &&
                initialTask.recurrence &&
                initialTask.recurrence.completedDates.length > 0
                  ? initialTask.recurrence.startDate
                  : scheduledDate,
            }
          : undefined,
    };

    onSave(nextTask);
  };

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <form
        className="sheet-panel"
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
      >
        <div className="sheet-header">
          <h2>{isEditing ? 'Edit task' : 'New task'}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="sheet-body">
          <div className="field-group">
            <input
              id="task-title"
              className="text-input"
              placeholder="What do you want to get done?"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              autoFocus
              required
            />
          </div>

          <div className="field-group">
            <span className="field-label">Priority</span>
            <div className="segmented segmented-3">
              {(['high', 'medium', 'low'] as Priority[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  className={`seg-btn ${priority === p ? 'active' : ''}`}
                  onClick={() => setPriority(p)}
                >
                  <span className={`priority-dot priority-${p}`} />
                  {p[0].toUpperCase() + p.slice(1)}
                </button>
              ))}
            </div>
          </div>

          <div className="field-group">
            <span className="field-label">When</span>
            <div className="chip-row">
              {[
                { label: 'Today', date: todayKey },
                { label: 'Tomorrow', date: addDays(todayKey, 1) },
                { label: 'In 2 days', date: addDays(todayKey, 2) },
                { label: 'Next week', date: addDays(todayKey, 7) },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  className={`pill-btn ${scheduledDate === preset.date ? 'active' : ''}`}
                  onClick={() => setScheduledDate(preset.date)}
                >
                  {preset.label}
                </button>
              ))}
            </div>
            <div className="row-2">
              <input
                type="date"
                className="text-input"
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                required
              />
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  type="time"
                  className="text-input"
                  value={scheduledTime}
                  onChange={(e) => setScheduledTime(e.target.value)}
                  aria-label="Time"
                />
                {scheduledTime && (
                  <button
                    type="button"
                    className="pill-btn"
                    onClick={() => setScheduledTime('')}
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="field-group">
            <span className="field-label">Repeat</span>
            <div className="segmented">
              <button
                type="button"
                className={`seg-btn ${kind === 'one-time' ? 'active' : ''}`}
                onClick={() => setKind('one-time')}
              >
                One-time
              </button>
              <button
                type="button"
                className={`seg-btn ${kind === 'recurring' ? 'active' : ''}`}
                onClick={() => setKind('recurring')}
              >
                Repeating
              </button>
            </div>
          </div>

          {kind === 'recurring' && (
            <div className="recurrence-box">
              <div className="field-group">
                <span className="field-label">How often</span>
                <div className="chip-row">
                  {[
                    { label: 'Every day', val: 1, unit: 'days' as const },
                    { label: 'Every 2 days', val: 2, unit: 'days' as const },
                    { label: 'Every 3 days', val: 3, unit: 'days' as const },
                    { label: 'Weekly', val: 1, unit: 'weeks' as const },
                  ].map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      className={`pill-btn ${
                        intervalValue === p.val && intervalUnit === p.unit ? 'active' : ''
                      }`}
                      onClick={() => {
                        setIntervalValue(p.val);
                        setIntervalUnit(p.unit);
                      }}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <div className="stepper-row">
                  <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Every</span>
                  <input
                    type="number"
                    min={1}
                    max={365}
                    className="text-input stepper-num"
                    value={intervalValue}
                    onChange={(e) => setIntervalValue(Math.max(1, Number(e.target.value) || 1))}
                  />
                  <select
                    className="select-input"
                    value={intervalUnit}
                    onChange={(e) => setIntervalUnit(e.target.value as IntervalUnit)}
                  >
                    <option value="days">{intervalValue === 1 ? 'Day' : 'Days'}</option>
                    <option value="weeks">{intervalValue === 1 ? 'Week' : 'Weeks'}</option>
                  </select>
                </div>
              </div>

              <div className="field-group">
                <span className="field-label">Next task schedules</span>
                <div className="segmented">
                  <button
                    type="button"
                    className={`seg-btn ${mode === 'fixed' ? 'active' : ''}`}
                    onClick={() => setMode('fixed')}
                  >
                    Fixed days
                  </button>
                  <button
                    type="button"
                    className={`seg-btn ${mode === 'after_completion' ? 'active' : ''}`}
                    onClick={() => setMode('after_completion')}
                  >
                    After I finish
                  </button>
                </div>
              </div>

              <div className="field-group">
                <span className="field-label">For how long</span>
                <select
                  className="select-input"
                  value={durationType}
                  onChange={(e) =>
                    setDurationType(e.target.value as RecurrenceDuration['type'])
                  }
                >
                  <option value="forever">Keep repeating</option>
                  <option value="days">For a set number of days</option>
                  <option value="occurrences">For a set number of times</option>
                  <option value="until_date">Until a specific date</option>
                </select>

                {durationType === 'days' && (
                  <div className="stepper-row">
                    <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>For</span>
                    <input
                      type="number"
                      min={1}
                      max={3650}
                      className="text-input stepper-num"
                      value={durationDays}
                      onChange={(e) => setDurationDays(Math.max(1, Number(e.target.value) || 1))}
                    />
                    <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>days</span>
                  </div>
                )}

                {durationType === 'occurrences' && (
                  <div className="stepper-row">
                    <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Repeat</span>
                    <input
                      type="number"
                      min={1}
                      max={1000}
                      className="text-input stepper-num"
                      value={durationOccurrences}
                      onChange={(e) =>
                        setDurationOccurrences(Math.max(1, Number(e.target.value) || 1))
                      }
                    />
                    <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>times</span>
                  </div>
                )}

                {durationType === 'until_date' && (
                  <input
                    type="date"
                    className="text-input"
                    min={scheduledDate}
                    value={durationEndDate}
                    onChange={(e) => setDurationEndDate(e.target.value)}
                  />
                )}
              </div>

              <div className="preview-callout">
                {formatRecurrenceSummary(previewRule)} · starts{' '}
                {formatHumanDateFull(scheduledDate, todayKey)}
              </div>
            </div>
          )}

          <div className="row-2">
            <div className="field-group">
              <label className="field-label" htmlFor="task-notes">
                Notes
              </label>
              <input
                id="task-notes"
                className="text-input"
                placeholder="Optional note..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="task-category">
                Group
              </label>
              <select
                id="task-category"
                className="select-input"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {DEFAULT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="sheet-footer">
          {isEditing && onDelete && initialTask && (
            <button
              type="button"
              className="btn-danger"
              onClick={() => onDelete(initialTask.id)}
              aria-label="Delete task"
            >
              <Trash2 size={16} />
            </button>
          )}
          {isEditing &&
            initialTask?.kind === 'recurring' &&
            !initialTask.completed &&
            onSkip && (
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  onSkip(initialTask);
                  onClose();
                }}
              >
                <SkipForward size={15} /> Skip once
              </button>
            )}
          <button type="submit" className="btn-primary">
            {isEditing ? 'Save' : 'Add task'}
          </button>
        </div>
      </form>
    </div>
  );
}
