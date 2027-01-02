import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ThemePalette } from '../theme/colors';
import { DateKey, Priority, Task } from '../types/todo';
import { computeDailyStreak, getDailyCompletedDates } from '../utils/daily';
import { formatReminderShort } from '../utils/notificationPlanner';
import {
  formatHumanDateFull,
  formatRecurrenceShort,
  formatTime12h,
} from '../utils/recurrence';

interface TaskCardProps {
  task: Task;
  todayKey: DateKey;
  colors: ThemePalette;
  isCompletedView?: boolean;
  onToggleComplete: (task: Task) => void;
  onEdit: (task: Task) => void;
  onRescheduleToday?: (task: Task) => void;
  hideDateChip?: boolean;
  projectedLabel?: string;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
}

function getPriorityColors(priority: Priority, colors: ThemePalette) {
  if (priority === 'high') {
    return { bg: colors.dangerSoft, border: colors.danger, fg: colors.danger };
  }
  if (priority === 'medium') {
    return { bg: colors.warningSoft, border: colors.warning, fg: colors.warning };
  }
  return { bg: colors.successSoft, border: colors.accent, fg: colors.accentStrong };
}

export function TaskCard({
  task,
  todayKey,
  colors,
  isCompletedView = false,
  onToggleComplete,
  onEdit,
  onRescheduleToday,
  hideDateChip = false,
  projectedLabel,
  canMoveUp = false,
  canMoveDown = false,
  onMoveUp,
  onMoveDown,
}: TaskCardProps) {
  const isDaily = task.kind === 'daily';
  const isDone = isCompletedView || task.completed;
  const isOverdue = !isDaily && !isDone && task.scheduledDate < todayKey;
  const isRecurring = task.kind === 'recurring' && !!task.recurrence;
  const hasReminder = Boolean(task.reminder?.enabled && task.scheduledTime);
  const dailyStreak = isDaily
    ? computeDailyStreak(getDailyCompletedDates(task), todayKey).current
    : 0;

  const pColors = getPriorityColors(task.priority, colors);

  const hasMeta =
    (!hideDateChip && !isDaily) ||
    !!task.scheduledTime ||
    hasReminder ||
    isDaily ||
    (isRecurring && !!task.recurrence);

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: isDone ? colors.bgSurfaceLow : colors.bgSurface,
          borderColor: isOverdue ? colors.danger : colors.border,
          opacity: isDone ? 0.7 : 1,
        },
      ]}
    >
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: isDone }}
        accessibilityLabel={isDone ? `Undo ${task.title}` : `Complete ${task.title}`}
        onPress={() => onToggleComplete(task)}
        hitSlop={8}
        style={({ pressed }) => [
          styles.checkBtn,
          {
            backgroundColor: isDone ? colors.accent : pColors.bg,
            borderColor: isDone ? colors.accent : pColors.border,
            transform: [{ scale: pressed ? 0.88 : 1 }],
          },
        ]}
      >
        {isDone && <Ionicons name="checkmark" size={14} color="#ffffff" />}
      </Pressable>

      <Pressable style={styles.body} onPress={() => onEdit(task)}>
        <Text
          style={[
            styles.title,
            {
              color: isDone ? colors.textSecondary : colors.textPrimary,
              textDecorationLine: isDone ? 'line-through' : 'none',
            },
          ]}
        >
          {task.title}
        </Text>

        {!!task.notes && (
          <Text
            style={[styles.notes, { color: colors.textSecondary }]}
            numberOfLines={2}
          >
            {task.notes}
          </Text>
        )}

        {hasMeta && (
          <View style={styles.metaRow}>
            {!hideDateChip && !isDaily && (
              <View
                style={[
                  styles.metaPill,
                  {
                    backgroundColor: isOverdue
                      ? colors.dangerSoft
                      : colors.bgSurface2,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.metaText,
                    {
                      color: isOverdue ? colors.danger : colors.textSecondary,
                      fontWeight: isOverdue ? '600' : '500',
                    },
                  ]}
                >
                  {projectedLabel ?? formatHumanDateFull(task.scheduledDate, todayKey)}
                </Text>
              </View>
            )}

            {isDaily && (
              <View style={[styles.metaPill, { backgroundColor: colors.accentSoftTint }]}>
                <Ionicons name="sparkles" size={11} color={colors.accent} />
                <Text style={[styles.metaText, { color: colors.accent }]}>
                  Daily habit
                </Text>
              </View>
            )}

            {isDaily && dailyStreak > 0 && (
              <View style={[styles.metaPill, { backgroundColor: colors.warningSoft }]}>
                <Ionicons name="flame" size={11} color={colors.warning} />
                <Text style={[styles.metaText, { color: colors.warning, fontWeight: '700' }]}>
                  {dailyStreak}d
                </Text>
              </View>
            )}

            {!!task.scheduledTime && (
              <View style={[styles.metaPill, { backgroundColor: colors.bgSurface2 }]}>
                <Ionicons name="time-outline" size={11} color={colors.textSecondary} />
                <Text style={[styles.metaText, { color: colors.textSecondary }]}>
                  {formatTime12h(task.scheduledTime)}
                </Text>
              </View>
            )}

            {hasReminder && (
              <View style={[styles.metaPill, { backgroundColor: colors.accentSoftTint }]}>
                <Ionicons name="notifications-outline" size={11} color={colors.accent} />
                <Text style={[styles.metaText, { color: colors.accent }]}>
                  {formatReminderShort(task.reminder)}
                </Text>
              </View>
            )}

            {isRecurring && task.recurrence && (
              <View style={[styles.metaPill, { backgroundColor: colors.accentSoftTint }]}>
                <Ionicons name="repeat" size={11} color={colors.accent} />
                <Text style={[styles.metaText, { color: colors.accent }]}>
                  {formatRecurrenceShort(task.recurrence)}
                </Text>
              </View>
            )}
          </View>
        )}
      </Pressable>

      {(isOverdue && onRescheduleToday) || canMoveUp || canMoveDown ? (
        <View style={styles.rightActions}>
          {isOverdue && onRescheduleToday && (
            <Pressable
              onPress={() => onRescheduleToday(task)}
              style={[
                styles.miniBtn,
                { backgroundColor: colors.bgSurface2, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.miniBtnText, { color: colors.textPrimary }]}>Today</Text>
            </Pressable>
          )}
          {(canMoveUp || canMoveDown) && (
            <View style={styles.reorderCol}>
              <Pressable
                disabled={!canMoveUp}
                onPress={onMoveUp}
                hitSlop={4}
                style={{ opacity: canMoveUp ? 1 : 0.25, padding: 2 }}
                accessibilityLabel={`Move ${task.title} up`}
              >
                <Ionicons name="chevron-up" size={15} color={colors.textSecondary} />
              </Pressable>
              <Pressable
                disabled={!canMoveDown}
                onPress={onMoveDown}
                hitSlop={4}
                style={{ opacity: canMoveDown ? 1 : 0.25, padding: 2 }}
                accessibilityLabel={`Move ${task.title} down`}
              >
                <Ionicons name="chevron-down" size={15} color={colors.textSecondary} />
              </Pressable>
            </View>
          )}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 15,
    borderRadius: 20,
    borderWidth: 1,
    shadowColor: '#24201c',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  checkBtn: {
    width: 24,
    height: 24,
    marginTop: 1,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 21,
  },
  notes: {
    marginTop: 3,
    fontSize: 13,
    lineHeight: 18,
  },
  metaRow: {
    marginTop: 8,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  metaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  metaText: {
    fontSize: 11,
    fontWeight: '500',
  },
  rightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  miniBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  miniBtnText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  reorderCol: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
