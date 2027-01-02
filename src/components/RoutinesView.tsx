import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ThemePalette } from '../theme/colors';
import { DateKey, Priority, Task } from '../types/todo';
import {
  computeDailyStreak,
  getDailyCompletedDates,
  getLast7Days,
  isDailyCompletedOn,
} from '../utils/daily';
import { formatReminderShort } from '../utils/notificationPlanner';
import { sortTasksByPriorityAndOrder } from '../utils/ordering';
import {
  formatHumanDateFull,
  formatRecurrenceShort,
  formatTime12h,
} from '../utils/recurrence';

interface RoutinesViewProps {
  tasks: Task[];
  todayKey: DateKey;
  colors: ThemePalette;
  onToggleDaily: (task: Task) => void;
  onCompleteRecurring: (task: Task) => void;
  onUndoRecurring: (task: Task) => void;
  onSkipRecurring: (task: Task) => void;
  onEdit: (task: Task) => void;
  onCreateRoutine: () => void;
}

function getPriorityStyle(priority: Priority, colors: ThemePalette) {
  if (priority === 'high') {
    return { bg: colors.dangerSoft, border: colors.danger };
  }
  if (priority === 'medium') {
    return { bg: colors.warningSoft, border: colors.warning };
  }
  return { bg: colors.successSoft, border: colors.accent };
}

interface DailyHabitCardProps {
  task: Task;
  todayKey: DateKey;
  colors: ThemePalette;
  doneToday: boolean;
  onToggle: (task: Task) => void;
  onEdit: (task: Task) => void;
}

function DailyHabitCard({
  task,
  todayKey,
  colors,
  doneToday,
  onToggle,
  onEdit,
}: DailyHabitCardProps) {
  const completedDates = getDailyCompletedDates(task);
  const streak = computeDailyStreak(completedDates, todayKey);
  const last7Days = getLast7Days(completedDates, todayKey);
  const hasReminder = Boolean(task.reminder?.enabled && task.scheduledTime);
  const pStyle = getPriorityStyle(task.priority, colors);

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: doneToday ? colors.bgSurfaceLow : colors.bgSurface,
          borderColor: colors.border,
          opacity: doneToday ? 0.72 : 1,
        },
      ]}
    >
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: doneToday }}
        accessibilityLabel={
          doneToday
            ? `Undo ${task.title} for today`
            : `Complete ${task.title} for today`
        }
        onPress={() => onToggle(task)}
        hitSlop={8}
        style={({ pressed }) => [
          styles.checkBtn,
          {
            backgroundColor: doneToday ? colors.accent : pStyle.bg,
            borderColor: doneToday ? colors.accent : pStyle.border,
            transform: [{ scale: pressed ? 0.88 : 1 }],
          },
        ]}
      >
        {doneToday && <Ionicons name="checkmark" size={14} color="#ffffff" />}
      </Pressable>

      <Pressable style={styles.body} onPress={() => onEdit(task)}>
        <View style={styles.cardTop}>
          <Text
            style={[
              styles.title,
              {
                color: doneToday ? colors.textSecondary : colors.textPrimary,
                textDecorationLine: doneToday ? 'line-through' : 'none',
              },
            ]}
          >
            {task.title}
          </Text>

          {streak.current > 0 && (
            <View style={[styles.streakPill, { backgroundColor: colors.warningSoft }]}>
              <Ionicons name="flame" size={12} color={colors.warning} />
              <Text style={[styles.streakText, { color: colors.warning }]}>
                {streak.current}d
              </Text>
            </View>
          )}
        </View>

        {!!task.notes && (
          <Text style={[styles.notes, { color: colors.textSecondary }]} numberOfLines={2}>
            {task.notes}
          </Text>
        )}

        <View
          style={[
            styles.dotsStrip,
            { backgroundColor: colors.bgSurfaceLow, borderColor: colors.border },
          ]}
        >
          {last7Days.map((day) => (
            <View key={day.dateKey} style={styles.dotCol}>
              <Text
                style={[
                  styles.dotLabel,
                  {
                    color: day.isToday
                      ? colors.mode === 'dark'
                        ? colors.accent
                        : colors.accentStrong
                      : colors.textMuted,
                    fontWeight: day.isToday ? '700' : '600',
                  },
                ]}
              >
                {day.shortLabel}
              </Text>
              <View
                style={[
                  styles.dotCircle,
                  {
                    backgroundColor: day.completed
                      ? colors.accent
                      : day.isToday
                        ? 'transparent'
                        : colors.bgSurface3,
                    borderColor:
                      day.completed || day.isToday ? colors.accent : 'transparent',
                  },
                ]}
              />
            </View>
          ))}
        </View>

        {(task.scheduledTime || streak.best > streak.current) && (
          <View style={styles.metaRow}>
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
            {streak.best > streak.current && streak.best >= 2 && (
              <View style={[styles.metaPill, { backgroundColor: colors.bgSurface2 }]}>
                <Text style={[styles.metaText, { color: colors.textSecondary }]}>
                  Best {streak.best}d
                </Text>
              </View>
            )}
          </View>
        )}
      </Pressable>
    </View>
  );
}

interface PeriodicRoutineCardProps {
  task: Task;
  todayKey: DateKey;
  colors: ThemePalette;
  isCompletedView?: boolean;
  isUpcoming?: boolean;
  onToggle: (task: Task) => void;
  onSkip?: (task: Task) => void;
  onEdit: (task: Task) => void;
}

function PeriodicRoutineCard({
  task,
  todayKey,
  colors,
  isCompletedView = false,
  isUpcoming = false,
  onToggle,
  onSkip,
  onEdit,
}: PeriodicRoutineCardProps) {
  const pStyle = getPriorityStyle(task.priority, colors);
  const isWaiting = !isCompletedView && !isUpcoming && task.scheduledDate < todayKey;
  const hasReminder = Boolean(task.reminder?.enabled && task.scheduledTime);

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: isCompletedView ? colors.bgSurfaceLow : colors.bgSurface,
          borderColor: colors.border,
          opacity: isCompletedView ? 0.72 : isUpcoming ? 0.88 : 1,
        },
      ]}
    >
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: isCompletedView }}
        accessibilityLabel={
          isCompletedView ? `Undo ${task.title}` : `Complete ${task.title}`
        }
        onPress={() => onToggle(task)}
        hitSlop={8}
        style={({ pressed }) => [
          styles.checkBtn,
          {
            backgroundColor: isCompletedView ? colors.accent : pStyle.bg,
            borderColor: isCompletedView ? colors.accent : pStyle.border,
            transform: [{ scale: pressed ? 0.88 : 1 }],
          },
        ]}
      >
        {isCompletedView && <Ionicons name="checkmark" size={14} color="#ffffff" />}
      </Pressable>

      <Pressable style={styles.body} onPress={() => onEdit(task)}>
        <Text
          style={[
            styles.title,
            {
              color: isCompletedView ? colors.textSecondary : colors.textPrimary,
              textDecorationLine: isCompletedView ? 'line-through' : 'none',
            },
          ]}
        >
          {task.title}
        </Text>

        {!!task.notes && (
          <Text style={[styles.notes, { color: colors.textSecondary }]} numberOfLines={2}>
            {task.notes}
          </Text>
        )}

        <View style={styles.metaRow}>
          {task.recurrence && (
            <View style={[styles.metaPill, { backgroundColor: colors.accentSoftTint }]}>
              <Ionicons name="repeat" size={11} color={colors.accent} />
              <Text style={[styles.metaText, { color: colors.accent }]}>
                {formatRecurrenceShort(task.recurrence)}
              </Text>
            </View>
          )}

          {isUpcoming && (
            <View style={[styles.metaPill, { backgroundColor: colors.bgSurface2 }]}>
              <Ionicons name="calendar-outline" size={11} color={colors.textSecondary} />
              <Text style={[styles.metaText, { color: colors.textSecondary }]}>
                {formatHumanDateFull(task.scheduledDate, todayKey)}
              </Text>
            </View>
          )}

          {isWaiting && (
            <View style={[styles.metaPill, { backgroundColor: colors.warningSoft }]}>
              <Text style={[styles.metaText, { color: colors.warning, fontWeight: '600' }]}>
                Waiting · {formatHumanDateFull(task.scheduledDate, todayKey)}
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
        </View>
      </Pressable>

      {!isCompletedView && !isUpcoming && onSkip && (
        <Pressable
          onPress={() => onSkip(task)}
          style={[
            styles.skipBtn,
            { backgroundColor: colors.bgSurface2, borderColor: colors.border },
          ]}
          accessibilityLabel={`Skip ${task.title}`}
        >
          <Ionicons
            name="play-skip-forward-outline"
            size={13}
            color={colors.textSecondary}
          />
          <Text style={[styles.skipText, { color: colors.textSecondary }]}>Skip</Text>
        </Pressable>
      )}
    </View>
  );
}

export function RoutinesView({
  tasks,
  todayKey,
  colors,
  onToggleDaily,
  onCompleteRecurring,
  onUndoRecurring,
  onSkipRecurring,
  onEdit,
  onCreateRoutine,
}: RoutinesViewProps) {
  const [completedOpen, setCompletedOpen] = useState(true);
  const [upcomingOpen, setUpcomingOpen] = useState(true);

  const dailyTasks = sortTasksByPriorityAndOrder(
    tasks.filter((t) => t.kind === 'daily')
  );
  const remainingDaily = dailyTasks.filter((t) => !isDailyCompletedOn(t, todayKey));
  const completedDaily = dailyTasks.filter((t) => isDailyCompletedOn(t, todayKey));

  const activePeriodic = tasks.filter((t) => t.kind === 'recurring' && !t.completed);
  const duePeriodic = sortTasksByPriorityAndOrder(
    activePeriodic.filter((t) => t.scheduledDate <= todayKey)
  );
  const upcomingPeriodic = [...activePeriodic.filter((t) => t.scheduledDate > todayKey)].sort(
    (a, b) => a.scheduledDate.localeCompare(b.scheduledDate)
  );

  const completedPeriodicToday = sortTasksByPriorityAndOrder(
    tasks.filter(
      (t) =>
        t.kind === 'recurring' && !!t.recurrence?.completedDates.includes(todayKey)
    )
  );

  const totalRoutines = dailyTasks.length + activePeriodic.length;
  const dueTodayCount = remainingDaily.length + duePeriodic.length;
  const doneTodayCount = completedDaily.length + completedPeriodicToday.length;
  const totalToday = dueTodayCount + doneTodayCount;
  const pct = totalToday === 0 ? 0 : Math.round((doneTodayCount / totalToday) * 100);

  const topActiveStreak = dailyTasks.reduce((best, task) => {
    const { current } = computeDailyStreak(getDailyCompletedDates(task), todayKey);
    return Math.max(best, current);
  }, 0);

  return (
    <View style={styles.container}>
      {/* Routines Progress Card */}
      <View
        style={[
          styles.rhythmCard,
          { backgroundColor: colors.bgSurface, borderColor: colors.border },
        ]}
      >
        <View style={styles.rhythmTop}>
          <View style={styles.rhythmTitleRow}>
            <Ionicons name="repeat" size={18} color={colors.accent} />
            <Text style={[styles.rhythmTitle, { color: colors.textPrimary }]}>
              Routine Rhythm
            </Text>
          </View>
          <View style={[styles.rhythmBadge, { backgroundColor: colors.bgSurface3 }]}>
            <Text style={[styles.rhythmBadgeText, { color: colors.textSecondary }]}>
              {totalToday === 0
                ? 'No routines due'
                : `${doneTodayCount} of ${totalToday} done`}
            </Text>
          </View>
        </View>

        <View style={[styles.track, { backgroundColor: colors.bgSurface3 }]}>
          <View
            style={[styles.fill, { width: `${pct}%`, backgroundColor: colors.accent }]}
          />
        </View>

        <View style={styles.chipRow}>
          <View style={[styles.microChip, { backgroundColor: colors.bgSurfaceLow }]}>
            <View
              style={[
                styles.microDot,
                {
                  backgroundColor: dueTodayCount > 0 ? colors.warning : colors.accent,
                },
              ]}
            />
            <Text style={[styles.microChipText, { color: colors.textSecondary }]}>
              {totalRoutines === 0
                ? 'Add everyday or periodic routines'
                : dueTodayCount === 0
                  ? 'All routines done today'
                  : `${dueTodayCount} left today`}
            </Text>
          </View>

          {topActiveStreak > 0 && (
            <View style={[styles.microChip, { backgroundColor: colors.bgSurfaceLow }]}>
              <Ionicons name="flame" size={12} color={colors.warning} />
              <Text style={[styles.microChipText, { color: colors.textSecondary }]}>
                Top streak: {topActiveStreak} {topActiveStreak === 1 ? 'day' : 'days'}
              </Text>
            </View>
          )}
        </View>
      </View>

      {totalRoutines === 0 && doneTodayCount === 0 ? (
        <View
          style={[
            styles.emptyState,
            { backgroundColor: colors.bgSurface, borderColor: colors.borderStrong },
          ]}
        >
          <Ionicons name="repeat" size={26} color={colors.accent} />
          <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
            Build your routines
          </Text>
          <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
            Add everyday habits like reading or vitamins, plus repeating chores like
            watering plants every 2 days — all neatly separated from one-time tasks.
          </Text>
          <Pressable
            onPress={onCreateRoutine}
            style={[styles.primaryPill, { backgroundColor: colors.accentStrong }]}
          >
            <Ionicons name="add" size={16} color="#ffffff" />
            <Text style={styles.primaryPillText}>Add routine</Text>
          </Pressable>
        </View>
      ) : (
        <>
          {/* Section 1: Every Day Habits */}
          {dailyTasks.length > 0 && (
            <View style={styles.sectionBlock}>
              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
                  Every day
                </Text>
                <Text style={[styles.sectionCount, { color: colors.textMuted }]}>
                  {remainingDaily.length} left
                </Text>
              </View>

              {remainingDaily.length === 0 ? (
                <View
                  style={[
                    styles.emptyState,
                    {
                      backgroundColor: colors.bgSurface,
                      borderColor: colors.borderStrong,
                      paddingVertical: 18,
                    },
                  ]}
                >
                  <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
                    All everyday habits complete
                  </Text>
                  <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
                    Resets fresh tomorrow morning.
                  </Text>
                </View>
              ) : (
                remainingDaily.map((task) => (
                  <DailyHabitCard
                    key={task.id}
                    task={task}
                    todayKey={todayKey}
                    colors={colors}
                    doneToday={false}
                    onToggle={onToggleDaily}
                    onEdit={onEdit}
                  />
                ))
              )}
            </View>
          )}

          {/* Section 2: Periodic Routines Due Today */}
          {duePeriodic.length > 0 && (
            <View style={styles.sectionBlock}>
              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
                  Repeating · Due today
                </Text>
                <Text style={[styles.sectionCount, { color: colors.textMuted }]}>
                  {duePeriodic.length} {duePeriodic.length === 1 ? 'routine' : 'routines'}
                </Text>
              </View>

              {duePeriodic.map((task) => (
                <PeriodicRoutineCard
                  key={task.id}
                  task={task}
                  todayKey={todayKey}
                  colors={colors}
                  onToggle={onCompleteRecurring}
                  onSkip={onSkipRecurring}
                  onEdit={onEdit}
                />
              ))}
            </View>
          )}

          {/* Section 3: Completed Today */}
          {doneTodayCount > 0 && (
            <View style={styles.sectionBlock}>
              <Pressable
                style={styles.accordionTrigger}
                onPress={() => setCompletedOpen((v) => !v)}
              >
                <View style={styles.accordionLeft}>
                  <Ionicons
                    name={completedOpen ? 'chevron-down' : 'chevron-forward'}
                    size={17}
                    color={colors.textSecondary}
                  />
                  <Text style={[styles.accordionTitle, { color: colors.textSecondary }]}>
                    Completed today ({doneTodayCount})
                  </Text>
                </View>
                <Text style={[styles.accordionAction, { color: colors.textSecondary }]}>
                  {completedOpen ? 'Hide' : 'Show'}
                </Text>
              </Pressable>

              {completedOpen && (
                <>
                  {completedDaily.map((task) => (
                    <DailyHabitCard
                      key={`daily-done-${task.id}`}
                      task={task}
                      todayKey={todayKey}
                      colors={colors}
                      doneToday
                      onToggle={onToggleDaily}
                      onEdit={onEdit}
                    />
                  ))}
                  {completedPeriodicToday.map((task) => (
                    <PeriodicRoutineCard
                      key={`rec-done-${task.id}`}
                      task={task}
                      todayKey={todayKey}
                      colors={colors}
                      isCompletedView
                      onToggle={onUndoRecurring}
                      onEdit={onEdit}
                    />
                  ))}
                </>
              )}
            </View>
          )}

          {/* Section 4: Upcoming Periodic Routines */}
          {upcomingPeriodic.length > 0 && (
            <View style={styles.sectionBlock}>
              <Pressable
                style={styles.accordionTrigger}
                onPress={() => setUpcomingOpen((v) => !v)}
              >
                <View style={styles.accordionLeft}>
                  <Ionicons
                    name={upcomingOpen ? 'chevron-down' : 'chevron-forward'}
                    size={17}
                    color={colors.textSecondary}
                  />
                  <Text style={[styles.accordionTitle, { color: colors.textSecondary }]}>
                    Upcoming routines ({upcomingPeriodic.length})
                  </Text>
                </View>
                <Text style={[styles.accordionAction, { color: colors.textSecondary }]}>
                  {upcomingOpen ? 'Hide' : 'Show'}
                </Text>
              </Pressable>

              {upcomingOpen &&
                upcomingPeriodic.map((task) => (
                  <PeriodicRoutineCard
                    key={`rec-up-${task.id}`}
                    task={task}
                    todayKey={todayKey}
                    colors={colors}
                    isUpcoming
                    onToggle={onCompleteRecurring}
                    onEdit={onEdit}
                  />
                ))}
            </View>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 18,
  },
  rhythmCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    gap: 12,
    shadowColor: '#24201c',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  rhythmTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  rhythmTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rhythmTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  rhythmBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  rhythmBadgeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  track: {
    width: '100%',
    height: 7,
    borderRadius: 999,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 999,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  microChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  microDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  microChipText: {
    fontSize: 11.5,
    fontWeight: '500',
  },
  sectionBlock: {
    gap: 10,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  sectionCount: {
    fontSize: 12,
    fontWeight: '600',
  },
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
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  title: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 21,
  },
  streakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 999,
  },
  streakText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  notes: {
    marginTop: 3,
    fontSize: 13,
    lineHeight: 18,
  },
  dotsStrip: {
    marginTop: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  dotCol: {
    alignItems: 'center',
    gap: 5,
    flex: 1,
  },
  dotLabel: {
    fontSize: 10,
  },
  dotCircle: {
    width: 11,
    height: 11,
    borderRadius: 5.5,
    borderWidth: 1.5,
  },
  metaRow: {
    marginTop: 9,
    flexDirection: 'row',
    flexWrap: 'wrap',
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
  skipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  skipText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  emptyState: {
    borderRadius: 20,
    borderWidth: 1,
    borderStyle: 'dashed',
    paddingVertical: 26,
    paddingHorizontal: 20,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  emptySub: {
    fontSize: 12.5,
    textAlign: 'center',
    lineHeight: 18,
  },
  primaryPill: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 15,
    paddingVertical: 9,
    borderRadius: 999,
  },
  primaryPillText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '600',
  },
  accordionTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
    paddingHorizontal: 4,
  },
  accordionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  accordionTitle: {
    fontSize: 14.5,
    fontWeight: '600',
  },
  accordionAction: {
    fontSize: 12,
    fontWeight: '500',
  },
});
