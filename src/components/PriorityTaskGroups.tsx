import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ThemePalette } from '../theme/colors';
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
  colors: ThemePalette;
  onComplete: (task: Task) => void;
  onEdit: (task: Task) => void;
  onRescheduleToday?: (task: Task) => void;
  onReorderPriority: (priority: Priority, orderedIds: string[]) => void;
  hideDateChip?: boolean;
  allowReorder?: boolean;
}

export function PriorityTaskGroups({
  entries,
  todayKey,
  colors,
  onComplete,
  onEdit,
  onRescheduleToday,
  onReorderPriority,
  hideDateChip = false,
  allowReorder = true,
}: PriorityTaskGroupsProps) {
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

  const moveItem = (priority: Priority, ids: string[], index: number, delta: -1 | 1) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= ids.length) return;
    const next = [...ids];
    [next[index], next[nextIdx]] = [next[nextIdx], next[index]];
    onReorderPriority(priority, next);
  };

  return (
    <View style={styles.stack}>
      {PRIORITY_LEVELS.map(({ priority, label }) => {
        const list = groupedTasks[priority];
        if (list.length === 0) return null;

        const orderedIds = list.map((t) => t.id);
        const dotColor =
          priority === 'high'
            ? colors.danger
            : priority === 'medium'
              ? colors.warning
              : colors.accent;
        const badgeBg =
          priority === 'high'
            ? colors.dangerSoft
            : priority === 'medium'
              ? colors.warningSoft
              : colors.successSoft;
        const badgeFg =
          priority === 'high'
            ? colors.danger
            : priority === 'medium'
              ? colors.warning
              : colors.mode === 'dark'
                ? colors.accent
                : colors.success;

        return (
          <View key={priority} style={styles.group}>
            <View style={styles.header}>
              <View style={styles.labelRow}>
                <View style={[styles.dot, { backgroundColor: dotColor }]} />
                <Text style={[styles.label, { color: colors.textPrimary }]}>{label}</Text>
              </View>
              <View style={[styles.countPill, { backgroundColor: badgeBg }]}>
                <Text style={[styles.countText, { color: badgeFg }]}>
                  {orderedIds.length} {orderedIds.length === 1 ? 'task' : 'tasks'}
                </Text>
              </View>
            </View>

            <View style={styles.list}>
              {orderedIds.map((id, idx) => {
                const entry = entryById.get(id);
                if (!entry) return null;
                return (
                  <TaskCard
                    key={id}
                    task={entry.task}
                    todayKey={todayKey}
                    colors={colors}
                    onToggleComplete={onComplete}
                    onEdit={onEdit}
                    onRescheduleToday={onRescheduleToday}
                    hideDateChip={hideDateChip}
                    projectedLabel={entry.projectedLabel}
                    canMoveUp={allowReorder && orderedIds.length > 1 && idx > 0}
                    canMoveDown={
                      allowReorder && orderedIds.length > 1 && idx < orderedIds.length - 1
                    }
                    onMoveUp={() => moveItem(priority, orderedIds, idx, -1)}
                    onMoveDown={() => moveItem(priority, orderedIds, idx, 1)}
                  />
                );
              })}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: {
    gap: 18,
  },
  group: {
    gap: 9,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  label: {
    fontSize: 14.5,
    fontWeight: '600',
  },
  countPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  countText: {
    fontSize: 11,
    fontWeight: '600',
  },
  list: {
    gap: 10,
  },
});
