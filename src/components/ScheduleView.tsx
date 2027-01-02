import React, { useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import DateTimePicker, {
  DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { ThemePalette } from '../theme/colors';
import { DateKey, Priority, Task } from '../types/todo';
import { PRIORITY_RANK } from '../utils/ordering';
import {
  addDays,
  formatDateKey,
  formatHumanDateFull,
  formatTime12h,
  parseDateKey,
  projectOccurrencesInRange,
} from '../utils/recurrence';
import { PriorityTaskGroups } from './PriorityTaskGroups';

interface ScheduleViewProps {
  tasks: Task[];
  todayKey: DateKey;
  colors: ThemePalette;
  onComplete: (task: Task) => void;
  onReorderPriority: (priority: Priority, orderedIds: string[]) => void;
  onEdit: (task: Task) => void;
  onScheduleOnDate: (date: DateKey) => void;
}

export function ScheduleView({
  tasks,
  todayKey,
  colors,
  onComplete,
  onReorderPriority,
  onEdit,
  onScheduleOnDate,
}: ScheduleViewProps) {
  const [selectedDate, setSelectedDate] = useState<DateKey>(todayKey);
  const [weekStart, setWeekStart] = useState<DateKey>(todayKey);
  const [showDatePicker, setShowDatePicker] = useState(false);

  const weekDays = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)),
    [weekStart]
  );

  const horizonEnd = addDays(todayKey, 20);
  const projectionStart = weekStart < todayKey ? weekStart : todayKey;

  const tasksByDate = useMemo(() => {
    const map = new Map<DateKey, Array<{ task: Task; isProjected: boolean }>>();
    for (const task of tasks) {
      if (task.completed || task.kind !== 'one-time') continue;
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

  const handlePickerChange = (event: DateTimePickerEvent, date?: Date) => {
    if (Platform.OS !== 'ios') {
      setShowDatePicker(false);
    }
    if (event.type === 'set' && date) {
      const key = formatDateKey(date);
      setSelectedDate(key);
      setWeekStart(key);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.sectionBlock}>
        <View style={styles.sectionHeader}>
          <Text style={[styles.monthTitle, { color: colors.textSecondary }]}>
            {parseDateKey(weekStart).toLocaleDateString('en-US', {
              month: 'long',
              year: 'numeric',
            })}
          </Text>
          <View style={styles.navControls}>
            <Pressable
              onPress={() => {
                setWeekStart(todayKey);
                setSelectedDate(todayKey);
              }}
              style={[
                styles.pillBtn,
                { backgroundColor: colors.bgSurface, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.pillText, { color: colors.textSecondary }]}>Today</Text>
            </Pressable>
            <Pressable
              onPress={() => setWeekStart(addDays(weekStart, -7))}
              style={[
                styles.smallIconBtn,
                { backgroundColor: colors.bgSurface, borderColor: colors.border },
              ]}
              accessibilityLabel="Previous week"
            >
              <Ionicons name="chevron-back" size={16} color={colors.textSecondary} />
            </Pressable>
            <Pressable
              onPress={() => setWeekStart(addDays(weekStart, 7))}
              style={[
                styles.smallIconBtn,
                { backgroundColor: colors.bgSurface, borderColor: colors.border },
              ]}
              accessibilityLabel="Next week"
            >
              <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
            </Pressable>
          </View>
        </View>

        {/* 7-Day Strip */}
        <View style={styles.weekStrip}>
          {weekDays.map((d) => {
            const dt = parseDateKey(d);
            const hasItems = (tasksByDate.get(d)?.length ?? 0) > 0;
            const isToday = d === todayKey;
            const isSelected = selectedDate === d;
            return (
              <Pressable
                key={d}
                onPress={() => setSelectedDate(d)}
                style={[
                  styles.dayPill,
                  {
                    backgroundColor: isSelected ? colors.accentStrong : colors.bgSurface,
                    borderColor: isSelected ? colors.accentStrong : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.dayName,
                    { color: isSelected ? '#ffffff' : colors.textSecondary },
                  ]}
                  numberOfLines={1}
                >
                  {isToday
                    ? 'Tod'
                    : dt.toLocaleDateString('en-US', { weekday: 'short' }).slice(0, 3)}
                </Text>
                <Text
                  style={[
                    styles.dayNum,
                    { color: isSelected ? '#ffffff' : colors.textPrimary },
                  ]}
                >
                  {dt.getDate()}
                </Text>
                <View
                  style={[
                    styles.dayDot,
                    {
                      backgroundColor: hasItems
                        ? isSelected
                          ? '#ffffff'
                          : colors.accent
                        : 'transparent',
                    },
                  ]}
                />
              </Pressable>
            );
          })}
        </View>

        {/* Focus Action Card */}
        <View
          style={[
            styles.focusCard,
            { backgroundColor: colors.bgSurface, borderColor: colors.border },
          ]}
        >
          <View style={styles.focusLeft}>
            <View style={[styles.focusIcon, { backgroundColor: colors.accentSoft }]}>
              <Ionicons
                name="calendar-outline"
                size={18}
                color={colors.mode === 'dark' ? colors.accent : colors.accentStrong}
              />
            </View>
            <View>
              <Text style={[styles.focusTitle, { color: colors.textPrimary }]}>
                {formatHumanDateFull(selectedDate, todayKey)}
              </Text>
              <Text style={[styles.focusSub, { color: colors.textSecondary }]}>
                {selectedEntries.length === 0
                  ? 'Open day'
                  : `${selectedEntries.length} planned`}
              </Text>
            </View>
          </View>

          <Pressable
            onPress={() => onScheduleOnDate(selectedDate)}
            style={[styles.activePill, { backgroundColor: colors.accentStrong }]}
          >
            <Ionicons name="add" size={15} color="#ffffff" />
            <Text style={styles.activePillText}>Schedule</Text>
          </Pressable>
        </View>

        {/* Jump to Date Picker Button */}
        <Pressable
          onPress={() => setShowDatePicker((v) => !v)}
          style={[
            styles.jumpDateBtn,
            { backgroundColor: colors.bgSurface2, borderColor: colors.border },
          ]}
        >
          <Ionicons name="calendar-number-outline" size={16} color={colors.textSecondary} />
          <Text style={[styles.jumpDateText, { color: colors.textPrimary }]}>
            Jump to date ({selectedDate})
          </Text>
        </Pressable>

        {showDatePicker && (
          <View>
            <DateTimePicker
              value={parseDateKey(selectedDate)}
              mode="date"
              display={Platform.OS === 'ios' ? 'inline' : 'default'}
              onChange={handlePickerChange}
            />
            {Platform.OS === 'ios' && (
              <Pressable
                onPress={() => setShowDatePicker(false)}
                style={[styles.pillBtn, { alignSelf: 'flex-end', marginTop: 6 }]}
              >
                <Text style={{ color: colors.accent, fontWeight: '600' }}>Done</Text>
              </Pressable>
            )}
          </View>
        )}
      </View>

      {/* Selected Day Tasks */}
      <View style={styles.sectionBlock}>
        {selectedEntries.length === 0 ? (
          <View
            style={[
              styles.emptyState,
              { backgroundColor: colors.bgSurface, borderColor: colors.borderStrong },
            ]}
          >
            <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
              Nothing scheduled for {formatHumanDateFull(selectedDate, todayKey)}.
            </Text>
          </View>
        ) : (
          <PriorityTaskGroups
            entries={selectedEntries.map(({ task, isProjected }) => ({
              task,
              projectedLabel: isProjected
                ? formatHumanDateFull(selectedDate, todayKey)
                : undefined,
            }))}
            todayKey={todayKey}
            colors={colors}
            onComplete={onComplete}
            onReorderPriority={onReorderPriority}
            onEdit={onEdit}
            hideDateChip
          />
        )}
      </View>

      {/* 14-Day Coming Up Timeline */}
      {upcomingDates.length > 0 && (
        <View style={styles.sectionBlock}>
          <Text style={[styles.monthTitle, { color: colors.textSecondary, paddingHorizontal: 4 }]}>
            Coming up
          </Text>
          <View style={[styles.timelineList, { borderLeftColor: colors.border }]}>
            {upcomingDates.map((d) => {
              const entries = tasksByDate.get(d) ?? [];
              return (
                <View key={d} style={styles.timelineDay}>
                  <View
                    style={[
                      styles.timelineNode,
                      { backgroundColor: colors.accent, borderColor: colors.bgApp },
                    ]}
                  />
                  <View style={styles.timelineDateRow}>
                    <Text style={[styles.timelineDateText, { color: colors.textPrimary }]}>
                      {formatHumanDateFull(d, todayKey)}
                    </Text>
                    <Text style={[styles.timelineCount, { color: colors.textSecondary }]}>
                      {entries.length} {entries.length === 1 ? 'task' : 'tasks'}
                    </Text>
                  </View>
                  <View style={styles.timelineChips}>
                    {entries.map(({ task }) => {
                      const dotColor =
                        task.priority === 'high'
                          ? colors.danger
                          : task.priority === 'medium'
                            ? colors.warning
                            : colors.accent;
                      return (
                        <Pressable
                          key={`tl-${d}-${task.id}`}
                          onPress={() => onEdit(task)}
                          style={[
                            styles.timelineChip,
                            {
                              backgroundColor: colors.bgSurface,
                              borderColor: colors.border,
                            },
                          ]}
                        >
                          <View style={[styles.smallDot, { backgroundColor: dotColor }]} />
                          <Text
                            style={[styles.timelineChipTitle, { color: colors.textPrimary }]}
                            numberOfLines={1}
                          >
                            {task.title}
                          </Text>
                          {!!task.scheduledTime && (
                            <Text style={[styles.timelineChipTime, { color: colors.textSecondary }]}>
                              {formatTime12h(task.scheduledTime)}
                            </Text>
                          )}
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              );
            })}
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 18,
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
  monthTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  navControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pillBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  pillText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  smallIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekStrip: {
    flexDirection: 'row',
    gap: 6,
  },
  dayPill: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 9,
    paddingHorizontal: 2,
    alignItems: 'center',
    gap: 4,
  },
  dayName: {
    fontSize: 10,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  dayNum: {
    fontSize: 15,
    fontWeight: '700',
  },
  dayDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  focusCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  focusLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  focusIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  focusTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  focusSub: {
    fontSize: 12,
  },
  activePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
  },
  activePillText: {
    color: '#ffffff',
    fontSize: 12.5,
    fontWeight: '600',
  },
  jumpDateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 14,
    borderWidth: 1,
  },
  jumpDateText: {
    fontSize: 13.5,
    fontWeight: '500',
  },
  emptyState: {
    borderRadius: 20,
    borderWidth: 1,
    borderStyle: 'dashed',
    paddingVertical: 26,
    paddingHorizontal: 18,
    alignItems: 'center',
  },
  emptySub: {
    fontSize: 13,
  },
  timelineList: {
    marginLeft: 6,
    paddingLeft: 16,
    borderLeftWidth: 2,
    gap: 14,
  },
  timelineDay: {
    position: 'relative',
    gap: 7,
  },
  timelineNode: {
    position: 'absolute',
    left: -23,
    top: 3,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2.5,
  },
  timelineDateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  timelineDateText: {
    fontSize: 13,
    fontWeight: '600',
  },
  timelineCount: {
    fontSize: 12,
  },
  timelineChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  timelineChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    maxWidth: '100%',
  },
  smallDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  timelineChipTitle: {
    fontSize: 12.5,
    fontWeight: '600',
    flexShrink: 1,
  },
  timelineChipTime: {
    fontSize: 11,
  },
});
