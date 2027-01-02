import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ThemePalette } from '../theme/colors';
import { DateKey, Priority, Task } from '../types/todo';
import {
  groupUpcomingTasksByDate,
  sortTasksByPriorityAndOrder,
} from '../utils/ordering';
import { formatHumanDateFull, parseDateKey } from '../utils/recurrence';
import { PriorityTaskGroups } from './PriorityTaskGroups';
import { TaskCard } from './TaskCard';

interface TodayViewProps {
  tasks: Task[];
  todayKey: DateKey;
  colors: ThemePalette;
  onComplete: (task: Task) => void;
  onUndo: (task: Task) => void;
  onRescheduleToday: (task: Task) => void;
  onRescheduleAllOverdue: () => void;
  onReorderPriority: (priority: Priority, orderedIds: string[]) => void;
  onEdit: (task: Task) => void;
  onCreateNew: (date?: DateKey) => void;
  onOpenSchedule: () => void;
}

export function TodayView({
  tasks,
  todayKey,
  colors,
  onComplete,
  onUndo,
  onRescheduleToday,
  onRescheduleAllOverdue,
  onReorderPriority,
  onEdit,
  onCreateNew,
  onOpenSchedule,
}: TodayViewProps) {
  const [completedOpen, setCompletedOpen] = useState(true);
  const [showOverdueList, setShowOverdueList] = useState(false);

  // Strictly one-time tasks (all routines live on the Routines tab)
  const oneTimeTasks = tasks.filter((t) => t.kind === 'one-time');

  const overdueTasks = sortTasksByPriorityAndOrder(
    oneTimeTasks.filter((t) => !t.completed && t.scheduledDate < todayKey)
  );

  const dueTodayTasks = sortTasksByPriorityAndOrder(
    oneTimeTasks.filter((t) => !t.completed && t.scheduledDate === todayKey)
  );

  const upcomingDateGroups = groupUpcomingTasksByDate(oneTimeTasks, todayKey);
  const upcomingTotalCount = upcomingDateGroups.reduce(
    (sum, group) => sum + group.tasks.length,
    0
  );
  const nextUpcomingGroup = upcomingDateGroups[0];

  const completedTodayTasks = sortTasksByPriorityAndOrder(
    oneTimeTasks.filter((t) => t.completed && t.scheduledDate === todayKey)
  );

  const totalToday = dueTodayTasks.length + completedTodayTasks.length;
  const pct =
    totalToday === 0 ? 0 : Math.round((completedTodayTasks.length / totalToday) * 100);
  const remainingTodayTotal = dueTodayTasks.length + overdueTasks.length;

  const shortTodayDate = parseDateKey(todayKey).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  return (
    <View style={styles.container}>
      {/* Progress Card */}
      <View
        style={[
          styles.rhythmCard,
          { backgroundColor: colors.bgSurface, borderColor: colors.border },
        ]}
      >
        <View style={styles.rhythmTop}>
          <View style={styles.rhythmTitleRow}>
            <Ionicons name="sunny-outline" size={18} color={colors.accent} />
            <Text style={[styles.rhythmTitle, { color: colors.textPrimary }]}>
              Today&apos;s Focus
            </Text>
          </View>
          <View style={[styles.rhythmBadge, { backgroundColor: colors.bgSurface3 }]}>
            <Text style={[styles.rhythmBadgeText, { color: colors.textSecondary }]}>
              {totalToday === 0
                ? 'No tasks today'
                : `${completedTodayTasks.length} of ${totalToday} done`}
            </Text>
          </View>
        </View>

        <View style={[styles.track, { backgroundColor: colors.bgSurface3 }]}>
          <View
            style={[
              styles.fill,
              { width: `${pct}%`, backgroundColor: colors.accent },
            ]}
          />
        </View>

        <View style={styles.chipRow}>
          <View style={[styles.microChip, { backgroundColor: colors.bgSurfaceLow }]}>
            <View
              style={[
                styles.microDot,
                {
                  backgroundColor:
                    remainingTodayTotal > 0 ? colors.warning : colors.accent,
                },
              ]}
            />
            <Text style={[styles.microChipText, { color: colors.textSecondary }]}>
              {remainingTodayTotal === 0
                ? 'Today clear'
                : `${remainingTodayTotal} due today`}
            </Text>
          </View>

          {upcomingTotalCount > 0 && (
            <Pressable
              onPress={onOpenSchedule}
              style={[
                styles.microChip,
                {
                  backgroundColor: colors.bgSurfaceLow,
                  borderWidth: 1,
                  borderColor: colors.border,
                },
              ]}
            >
              <View style={[styles.microDot, { backgroundColor: colors.accent }]} />
              <Text style={[styles.microChipText, { color: colors.textSecondary }]}>
                {upcomingTotalCount} in Schedule
              </Text>
            </Pressable>
          )}
        </View>
      </View>

      {/* Overdue Banner */}
      {overdueTasks.length > 0 && (
        <View style={styles.sectionBlock}>
          <View
            style={[
              styles.overdueBanner,
              { backgroundColor: colors.dangerSoft, borderColor: colors.danger },
            ]}
          >
            <Pressable
              style={styles.overdueLeft}
              onPress={() => setShowOverdueList((v) => !v)}
            >
              <View style={[styles.overdueDot, { backgroundColor: colors.danger }]} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.overdueKicker, { color: colors.danger }]}>
                  {overdueTasks.length} OVERDUE · {showOverdueList ? 'HIDE' : 'TAP TO VIEW'}
                </Text>
                <Text
                  style={[styles.overduePreview, { color: colors.textPrimary }]}
                  numberOfLines={1}
                >
                  {overdueTasks[0].title}
                </Text>
              </View>
            </Pressable>

            <Pressable
              onPress={onRescheduleAllOverdue}
              style={[styles.overdueBtn, { backgroundColor: colors.bgSurface }]}
            >
              <Ionicons name="arrow-forward" size={13} color={colors.danger} />
              <Text style={[styles.overdueBtnText, { color: colors.danger }]}>
                Move today
              </Text>
            </Pressable>
          </View>

          {showOverdueList && (
            <PriorityTaskGroups
              entries={overdueTasks.map((task) => ({ task }))}
              todayKey={todayKey}
              colors={colors}
              onComplete={onComplete}
              onRescheduleToday={onRescheduleToday}
              onReorderPriority={onReorderPriority}
              onEdit={onEdit}
            />
          )}
        </View>
      )}

      {/* Today Section */}
      <View style={styles.sectionBlock}>
        <View style={[styles.dateHeader, { borderBottomColor: colors.border }]}>
          <View style={styles.dateTitleGroup}>
            <View style={[styles.todayBadge, { backgroundColor: colors.accentSoft }]}>
              <Ionicons
                name="sunny-outline"
                size={13}
                color={colors.mode === 'dark' ? colors.accent : colors.accentStrong}
              />
              <Text
                style={[
                  styles.todayBadgeText,
                  { color: colors.mode === 'dark' ? colors.accent : colors.accentStrong },
                ]}
              >
                Today
              </Text>
            </View>
            <Text style={[styles.dateSub, { color: colors.textSecondary }]}>
              {shortTodayDate}
            </Text>
          </View>
          <Text style={[styles.dateCount, { color: colors.textMuted }]}>
            {dueTodayTasks.length} {dueTodayTasks.length === 1 ? 'task' : 'tasks'}
          </Text>
        </View>

        {dueTodayTasks.length === 0 ? (
          <View
            style={[
              styles.emptyState,
              { backgroundColor: colors.bgSurface, borderColor: colors.borderStrong },
            ]}
          >
            <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
              Nothing left for today
            </Text>
            <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
              {upcomingTotalCount > 0
                ? 'Your upcoming tasks are waiting in Schedule.'
                : 'Tap + to add a task for today.'}
            </Text>
            <Pressable
              onPress={() => onCreateNew(todayKey)}
              style={[styles.primaryPill, { backgroundColor: colors.accentStrong }]}
            >
              <Ionicons name="add" size={16} color="#ffffff" />
              <Text style={styles.primaryPillText}>Add task for today</Text>
            </Pressable>
          </View>
        ) : (
          <PriorityTaskGroups
            entries={dueTodayTasks.map((task) => ({ task }))}
            todayKey={todayKey}
            colors={colors}
            onComplete={onComplete}
            onReorderPriority={onReorderPriority}
            onEdit={onEdit}
            hideDateChip
          />
        )}
      </View>

      {/* Upcoming Handoff Card */}
      {nextUpcomingGroup && (
        <Pressable
          onPress={onOpenSchedule}
          style={({ pressed }) => [
            styles.handoffCard,
            {
              backgroundColor: colors.bgSurface,
              borderColor: colors.border,
              transform: [{ scale: pressed ? 0.985 : 1 }],
            },
          ]}
        >
          <View style={styles.handoffLeft}>
            <View style={[styles.handoffIcon, { backgroundColor: colors.accentSoft }]}>
              <Ionicons
                name="calendar-outline"
                size={18}
                color={colors.mode === 'dark' ? colors.accent : colors.accentStrong}
              />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[styles.handoffTitle, { color: colors.textPrimary }]}>
                {upcomingTotalCount} upcoming {upcomingTotalCount === 1 ? 'task' : 'tasks'}
              </Text>
              <Text
                style={[styles.handoffSub, { color: colors.textSecondary }]}
                numberOfLines={1}
              >
                Next: {nextUpcomingGroup.tasks[0].title} ·{' '}
                {formatHumanDateFull(nextUpcomingGroup.date, todayKey)}
              </Text>
            </View>
          </View>

          <View style={styles.handoffCta}>
            <Text
              style={[
                styles.handoffCtaText,
                { color: colors.mode === 'dark' ? colors.accent : colors.accentStrong },
              ]}
            >
              Schedule
            </Text>
            <Ionicons
              name="chevron-forward"
              size={15}
              color={colors.mode === 'dark' ? colors.accent : colors.accentStrong}
            />
          </View>
        </Pressable>
      )}

      {/* Completed Today */}
      {completedTodayTasks.length > 0 && (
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
                Completed today ({completedTodayTasks.length})
              </Text>
            </View>
            <Text style={[styles.accordionAction, { color: colors.textSecondary }]}>
              {completedOpen ? 'Hide' : 'Show'}
            </Text>
          </Pressable>

          {completedOpen &&
            completedTodayTasks.map((task) => (
              <TaskCard
                key={`done-${task.id}`}
                task={task}
                todayKey={todayKey}
                colors={colors}
                isCompletedView
                onToggleComplete={onUndo}
                onEdit={onEdit}
                hideDateChip
              />
            ))}
        </View>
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
  overdueBanner: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  overdueLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  overdueDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  overdueKicker: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  overduePreview: {
    fontSize: 13,
    fontWeight: '500',
    marginTop: 1,
  },
  overdueBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
  },
  overdueBtnText: {
    fontSize: 12,
    fontWeight: '600',
  },
  dateHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 8,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
  },
  dateTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  todayBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: 999,
  },
  todayBadgeText: {
    fontSize: 13,
    fontWeight: '700',
  },
  dateSub: {
    fontSize: 12.5,
    fontWeight: '500',
  },
  dateCount: {
    fontSize: 12,
    fontWeight: '600',
  },
  emptyState: {
    borderRadius: 20,
    borderWidth: 1,
    borderStyle: 'dashed',
    paddingVertical: 24,
    paddingHorizontal: 18,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  emptySub: {
    fontSize: 12.5,
    textAlign: 'center',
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
  handoffCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  handoffLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    flex: 1,
    minWidth: 0,
  },
  handoffIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  handoffTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  handoffSub: {
    fontSize: 12,
    marginTop: 2,
  },
  handoffCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  handoffCtaText: {
    fontSize: 12.5,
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
