import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ThemePalette } from '../theme/colors';
import { DateKey, Priority, Task } from '../types/todo';
import { isDailyCompletedOn } from '../utils/daily';
import { sortTasksByPriorityAndOrder } from '../utils/ordering';
import { PriorityTaskGroups } from './PriorityTaskGroups';
import { TaskCard } from './TaskCard';

type FilterKind = 'all' | 'one-time' | 'routines' | 'completed';

interface TasksViewProps {
  tasks: Task[];
  todayKey: DateKey;
  colors: ThemePalette;
  onComplete: (task: Task) => void;
  onUndo: (task: Task) => void;
  onToggleDaily: (task: Task) => void;
  onReorderPriority: (priority: Priority, orderedIds: string[]) => void;
  onEdit: (task: Task) => void;
}

export function TasksView({
  tasks,
  todayKey,
  colors,
  onComplete,
  onUndo,
  onToggleDaily,
  onReorderPriority,
  onEdit,
}: TasksViewProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FilterKind>('all');

  const isActiveRoutine = (t: Task) =>
    t.kind === 'daily' || (t.kind === 'recurring' && !t.completed);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = tasks
      .filter((t) => {
        if (filter === 'completed') return t.kind !== 'daily' && t.completed;
        if (filter === 'routines') return isActiveRoutine(t);
        if (filter === 'one-time') return !t.completed && t.kind === 'one-time';
        return t.kind === 'daily' || !t.completed;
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

  const handleSearchToggle = (task: Task) => {
    if (task.kind === 'daily') {
      onToggleDaily(task);
    } else if (task.completed) {
      onUndo(task);
    } else {
      onComplete(task);
    }
  };

  const tabs: Array<{ id: FilterKind; label: string }> = [
    {
      id: 'all',
      label: `All (${tasks.filter((t) => t.kind === 'daily' || !t.completed).length})`,
    },
    {
      id: 'one-time',
      label: `One-time (${tasks.filter((t) => !t.completed && t.kind === 'one-time').length})`,
    },
    {
      id: 'routines',
      label: `Routines (${tasks.filter(isActiveRoutine).length})`,
    },
    {
      id: 'completed',
      label: `Done (${tasks.filter((t) => t.kind !== 'daily' && t.completed).length})`,
    },
  ];

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.searchBox,
          { backgroundColor: colors.bgSurface, borderColor: colors.border },
        ]}
      >
        <Ionicons name="search-outline" size={17} color={colors.textMuted} />
        <TextInput
          style={[styles.searchInput, { color: colors.textPrimary }]}
          placeholder="Search tasks, routines, notes, or groups..."
          placeholderTextColor={colors.textMuted}
          value={query}
          onChangeText={setQuery}
          autoFocus
        />
        {!!query && (
          <Pressable onPress={() => setQuery('')} hitSlop={8}>
            <Ionicons name="close-circle" size={18} color={colors.textMuted} />
          </Pressable>
        )}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipRow}
      >
        {tabs.map((tab) => {
          const active = filter === tab.id;
          return (
            <Pressable
              key={tab.id}
              onPress={() => setFilter(tab.id)}
              style={[
                styles.pillBtn,
                {
                  backgroundColor: active ? colors.accentStrong : colors.bgSurface,
                  borderColor: active ? colors.accentStrong : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.pillText,
                  { color: active ? '#ffffff' : colors.textSecondary },
                ]}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={styles.listBlock}>
        {filtered.length === 0 ? (
          <View
            style={[
              styles.emptyState,
              { backgroundColor: colors.bgSurface, borderColor: colors.borderStrong },
            ]}
          >
            <Ionicons name="list-outline" size={26} color={colors.textMuted} />
            <Text style={{ color: colors.textSecondary, fontSize: 13.5 }}>
              No tasks match yet.
            </Text>
          </View>
        ) : filter === 'completed' ? (
          filtered.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              todayKey={todayKey}
              colors={colors}
              isCompletedView
              onToggleComplete={onUndo}
              onEdit={onEdit}
            />
          ))
        ) : filter === 'routines' ? (
          filtered.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              todayKey={todayKey}
              colors={colors}
              isCompletedView={
                task.kind === 'daily'
                  ? isDailyCompletedOn(task, todayKey)
                  : Boolean(task.recurrence?.completedDates.includes(todayKey))
              }
              onToggleComplete={handleSearchToggle}
              onEdit={onEdit}
            />
          ))
        ) : (
          <PriorityTaskGroups
            entries={filtered.map((task) => ({ task }))}
            todayKey={todayKey}
            colors={colors}
            onComplete={handleSearchToggle}
            onReorderPriority={onReorderPriority}
            onEdit={onEdit}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 14,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 14.5,
    paddingVertical: 2,
  },
  chipRow: {
    gap: 7,
    paddingVertical: 2,
  },
  pillBtn: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  pillText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  listBlock: {
    gap: 10,
  },
  emptyState: {
    borderRadius: 20,
    borderWidth: 1,
    borderStyle: 'dashed',
    paddingVertical: 32,
    alignItems: 'center',
    gap: 8,
  },
});
