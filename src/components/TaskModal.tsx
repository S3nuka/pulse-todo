import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import DateTimePicker, {
  DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { ThemePalette } from '../theme/colors';
import {
  DateKey,
  IntervalUnit,
  Priority,
  RecurrenceDuration,
  RecurrenceMode,
  ReminderLeadMinutes,
  Task,
  TaskKind,
} from '../types/todo';
import { REMINDER_LEAD_OPTIONS } from '../utils/notificationPlanner';
import {
  addDays,
  formatDateKey,
  formatHumanDateFull,
  formatRecurrenceSummary,
  formatTime12h,
  parseDateKey,
} from '../utils/recurrence';
import { DEFAULT_CATEGORIES } from '../utils/storage';

interface TaskModalProps {
  visible: boolean;
  todayKey: DateKey;
  colors: ThemePalette;
  initialTask?: Task | null;
  defaultDate?: DateKey;
  defaultKind?: TaskKind;
  onClose: () => void;
  onSave: (task: Task) => void;
  onDelete?: (taskId: string) => void;
  onSkip?: (task: Task) => void;
}

const DAILY_TIME_PRESETS = [
  { label: 'Morning (8:00 AM)', value: '08:00' },
  { label: 'Midday (1:00 PM)', value: '13:00' },
  { label: 'Evening (9:00 PM)', value: '21:00' },
];

function parseTimeToDate(time24: string): Date {
  const dt = new Date();
  const parts = time24.split(':').map(Number);
  if (parts.length >= 2 && !Number.isNaN(parts[0]) && !Number.isNaN(parts[1])) {
    dt.setHours(parts[0], parts[1], 0, 0);
  } else {
    dt.setHours(9, 0, 0, 0);
  }
  return dt;
}

function formatDateToTime24(date: Date): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function TaskModal({
  visible,
  todayKey,
  colors,
  initialTask,
  defaultDate,
  defaultKind = 'one-time',
  onClose,
  onSave,
  onDelete,
  onSkip,
}: TaskModalProps) {
  const isEditing = !!initialTask;

  const [title, setTitle] = useState(initialTask?.title ?? '');
  const [notes, setNotes] = useState(initialTask?.notes ?? '');
  const [kind, setKind] = useState<TaskKind>(initialTask?.kind ?? defaultKind);
  const [priority, setPriority] = useState<Priority>(initialTask?.priority ?? 'medium');
  const [category, setCategory] = useState(initialTask?.category ?? 'Personal');
  const [scheduledDate, setScheduledDate] = useState<DateKey>(
    initialTask?.scheduledDate ?? defaultDate ?? todayKey
  );
  const [scheduledTime, setScheduledTime] = useState(initialTask?.scheduledTime ?? '');
  const [reminderEnabled, setReminderEnabled] = useState<boolean>(
    Boolean(initialTask?.reminder?.enabled && initialTask?.scheduledTime)
  );
  const [reminderLead, setReminderLead] = useState<ReminderLeadMinutes>(
    initialTask?.reminder?.leadMinutes ?? 0
  );

  const [intervalValue, setIntervalValue] = useState<string>(
    String(initialTask?.recurrence?.intervalValue ?? 2)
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
  const [durationDays, setDurationDays] = useState<string>(
    initialTask?.recurrence?.duration.type === 'days'
      ? String(initialTask.recurrence.duration.totalDays)
      : '30'
  );
  const [durationOccurrences, setDurationOccurrences] = useState<string>(
    initialTask?.recurrence?.duration.type === 'occurrences'
      ? String(initialTask.recurrence.duration.maxOccurrences)
      : '10'
  );
  const [durationEndDate, setDurationEndDate] = useState<DateKey>(
    initialTask?.recurrence?.duration.type === 'until_date'
      ? initialTask.recurrence.duration.endDate
      : addDays(scheduledDate, 14)
  );

  const [pickerMode, setPickerMode] = useState<'date' | 'time' | 'endDate' | null>(null);

  const isRoutine = kind !== 'one-time';
  const numericInterval = Math.max(1, parseInt(intervalValue, 10) || 1);

  const handleTimeChange = (nextTime: string) => {
    setScheduledTime(nextTime);
    if (!nextTime) {
      setReminderEnabled(false);
    }
  };

  const handleToggleReminder = () => {
    if (reminderEnabled) {
      setReminderEnabled(false);
      return;
    }
    if (!scheduledTime) {
      setScheduledTime(isRoutine ? '21:00' : '09:00');
    }
    setReminderEnabled(true);
  };

  const handleNativePicker = (event: DateTimePickerEvent, selected?: Date) => {
    const active = pickerMode;
    if (Platform.OS !== 'ios') {
      setPickerMode(null);
    }
    if (event.type !== 'set' || !selected) return;

    if (active === 'date') {
      setScheduledDate(formatDateKey(selected));
    } else if (active === 'time') {
      handleTimeChange(formatDateToTime24(selected));
    } else if (active === 'endDate') {
      setDurationEndDate(formatDateKey(selected));
    }
  };

  const buildDuration = (): RecurrenceDuration => {
    switch (durationType) {
      case 'days':
        return { type: 'days', totalDays: Math.max(1, parseInt(durationDays, 10) || 1) };
      case 'occurrences':
        return {
          type: 'occurrences',
          maxOccurrences: Math.max(1, parseInt(durationOccurrences, 10) || 1),
        };
      case 'until_date':
        return {
          type: 'until_date',
          endDate: durationEndDate || addDays(scheduledDate, 7),
        };
      default:
        return { type: 'forever' };
    }
  };

  const previewRule = {
    intervalValue: numericInterval,
    intervalUnit,
    mode,
    startDate: initialTask?.recurrence?.startDate ?? scheduledDate,
    duration: buildDuration(),
    completedDates: initialTask?.recurrence?.completedDates ?? [],
    skippedDates: initialTask?.recurrence?.skippedDates ?? [],
    history: initialTask?.recurrence?.history ?? [],
  };

  const handleSubmit = () => {
    const trimmed = title.trim();
    if (!trimmed) return;

    const nowIso = new Date().toISOString();
    const id =
      initialTask?.id ?? `task-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const effectiveTime = scheduledTime || undefined;
    const reminder =
      reminderEnabled && effectiveTime
        ? { enabled: true, leadMinutes: reminderLead }
        : undefined;

    const nextTask: Task = {
      id,
      title: trimmed,
      notes: notes.trim(),
      kind,
      priority,
      category,
      scheduledDate:
        kind === 'daily' ? initialTask?.scheduledDate ?? todayKey : scheduledDate,
      scheduledTime: effectiveTime,
      reminder,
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
      daily:
        kind === 'daily'
          ? {
              completedDates:
                initialTask?.daily?.completedDates ??
                initialTask?.recurrence?.completedDates ??
                [],
            }
          : undefined,
    };

    onSave(nextTask);
  };

  const modalTitle = isEditing
    ? isRoutine
      ? 'Edit routine'
      : 'Edit task'
    : isRoutine
      ? 'New routine'
      : 'New task';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={[styles.backdrop, { backgroundColor: colors.backdrop }]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

        <View
          style={[
            styles.sheet,
            { backgroundColor: colors.bgApp, borderTopColor: colors.border },
          ]}
        >
          {/* Header */}
          <View
            style={[
              styles.header,
              { backgroundColor: colors.bgSurface, borderBottomColor: colors.border },
            ]}
          >
            <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>
              {modalTitle}
            </Text>
            <Pressable
              onPress={onClose}
              style={[
                styles.closeBtn,
                { backgroundColor: colors.bgSurface2, borderColor: colors.border },
              ]}
              accessibilityLabel="Close"
            >
              <Ionicons name="close" size={18} color={colors.textSecondary} />
            </Pressable>
          </View>

          <ScrollView
            style={styles.bodyScroll}
            contentContainerStyle={styles.bodyContent}
            keyboardShouldPersistTaps="handled"
          >
            {/* Title */}
            <TextInput
              style={[
                styles.textInput,
                { backgroundColor: colors.bgSurface2, color: colors.textPrimary },
              ]}
              placeholder={
                isRoutine
                  ? 'e.g., Read 20 pages, Water plants...'
                  : 'What do you want to get done?'
              }
              placeholderTextColor={colors.textMuted}
              value={title}
              onChangeText={setTitle}
              autoFocus={!isEditing}
            />

            {/* Clean 2-Way Type Toggle: One-time vs Routine */}
            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Type</Text>
              <View style={[styles.segmented, { backgroundColor: colors.bgSurface2 }]}>
                <Pressable
                  onPress={() => setKind('one-time')}
                  style={[
                    styles.segBtn,
                    !isRoutine && { backgroundColor: colors.bgSurface },
                  ]}
                >
                  <Text
                    style={[
                      styles.segText,
                      { color: !isRoutine ? colors.textPrimary : colors.textSecondary },
                    ]}
                  >
                    One-time task
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    if (!isRoutine) setKind('daily');
                  }}
                  style={[
                    styles.segBtn,
                    isRoutine && { backgroundColor: colors.bgSurface },
                  ]}
                >
                  <Text
                    style={[
                      styles.segText,
                      { color: isRoutine ? colors.textPrimary : colors.textSecondary },
                    ]}
                  >
                    Routine
                  </Text>
                </Pressable>
              </View>
            </View>

            {/* Routine Cadence Selector (when Routine is active) */}
            {isRoutine && (
              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                  How often
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.chipRow}
                >
                  <Pressable
                    onPress={() => setKind('daily')}
                    style={[
                      styles.pillBtn,
                      {
                        backgroundColor:
                          kind === 'daily' ? colors.accentStrong : colors.bgSurface,
                        borderColor:
                          kind === 'daily' ? colors.accentStrong : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.pillText,
                        { color: kind === 'daily' ? '#ffffff' : colors.textSecondary },
                      ]}
                    >
                      Every day
                    </Text>
                  </Pressable>

                  {[
                    { label: 'Every 2 days', val: 2, unit: 'days' as const },
                    { label: 'Every 3 days', val: 3, unit: 'days' as const },
                    { label: 'Weekly', val: 1, unit: 'weeks' as const },
                    { label: 'Every 2 weeks', val: 2, unit: 'weeks' as const },
                  ].map((p) => {
                    const active =
                      kind === 'recurring' &&
                      numericInterval === p.val &&
                      intervalUnit === p.unit;
                    return (
                      <Pressable
                        key={p.label}
                        onPress={() => {
                          setKind('recurring');
                          setIntervalValue(String(p.val));
                          setIntervalUnit(p.unit);
                        }}
                        style={[
                          styles.pillBtn,
                          {
                            backgroundColor: active
                              ? colors.accentStrong
                              : colors.bgSurface,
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
                          {p.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            )}

            {/* Priority */}
            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                Priority
              </Text>
              <View style={[styles.segmented, { backgroundColor: colors.bgSurface2 }]}>
                {(['high', 'medium', 'low'] as Priority[]).map((p) => {
                  const active = priority === p;
                  const dotColor =
                    p === 'high'
                      ? colors.danger
                      : p === 'medium'
                        ? colors.warning
                        : colors.accent;
                  return (
                    <Pressable
                      key={p}
                      onPress={() => setPriority(p)}
                      style={[
                        styles.segBtn,
                        active && { backgroundColor: colors.bgSurface },
                      ]}
                    >
                      <View style={[styles.dot, { backgroundColor: dotColor }]} />
                      <Text
                        style={[
                          styles.segText,
                          { color: active ? colors.textPrimary : colors.textSecondary },
                        ]}
                      >
                        {p[0].toUpperCase() + p.slice(1)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Schedule Date & Time */}
            {kind === 'daily' ? (
              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                  Daily time (optional)
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.chipRow}
                >
                  {DAILY_TIME_PRESETS.map((preset) => {
                    const active = scheduledTime === preset.value;
                    return (
                      <Pressable
                        key={preset.value}
                        onPress={() => handleTimeChange(preset.value)}
                        style={[
                          styles.pillBtn,
                          {
                            backgroundColor: active
                              ? colors.accentStrong
                              : colors.bgSurface,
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
                          {preset.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>

                <View style={styles.row2}>
                  <Pressable
                    onPress={() => setPickerMode('time')}
                    style={[
                      styles.pickerBtn,
                      { backgroundColor: colors.bgSurface2, flex: 1 },
                    ]}
                  >
                    <Ionicons name="time-outline" size={16} color={colors.textSecondary} />
                    <Text style={[styles.pickerText, { color: colors.textPrimary }]}>
                      {scheduledTime ? formatTime12h(scheduledTime) : 'Pick custom time'}
                    </Text>
                  </Pressable>
                  {!!scheduledTime && (
                    <Pressable
                      onPress={() => handleTimeChange('')}
                      style={[
                        styles.pillBtn,
                        { backgroundColor: colors.bgSurface, borderColor: colors.border },
                      ]}
                    >
                      <Text style={[styles.pillText, { color: colors.textSecondary }]}>
                        Clear
                      </Text>
                    </Pressable>
                  )}
                </View>
              </View>
            ) : (
              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                  {kind === 'recurring' ? 'Starts on & time' : 'When'}
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.chipRow}
                >
                  {[
                    { label: 'Today', date: todayKey },
                    { label: 'Tomorrow', date: addDays(todayKey, 1) },
                    { label: 'In 2 days', date: addDays(todayKey, 2) },
                    { label: 'Next week', date: addDays(todayKey, 7) },
                  ].map((preset) => {
                    const active = scheduledDate === preset.date;
                    return (
                      <Pressable
                        key={preset.label}
                        onPress={() => setScheduledDate(preset.date)}
                        style={[
                          styles.pillBtn,
                          {
                            backgroundColor: active
                              ? colors.accentStrong
                              : colors.bgSurface,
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
                          {preset.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>

                <View style={styles.row2}>
                  <Pressable
                    onPress={() => setPickerMode('date')}
                    style={[
                      styles.pickerBtn,
                      { backgroundColor: colors.bgSurface2, flex: 1 },
                    ]}
                  >
                    <Ionicons
                      name="calendar-outline"
                      size={16}
                      color={colors.textSecondary}
                    />
                    <Text style={[styles.pickerText, { color: colors.textPrimary }]}>
                      {formatHumanDateFull(scheduledDate, todayKey)}
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => setPickerMode('time')}
                    style={[
                      styles.pickerBtn,
                      { backgroundColor: colors.bgSurface2, flex: 1 },
                    ]}
                  >
                    <Ionicons name="time-outline" size={16} color={colors.textSecondary} />
                    <Text style={[styles.pickerText, { color: colors.textPrimary }]}>
                      {scheduledTime ? formatTime12h(scheduledTime) : 'Add time'}
                    </Text>
                  </Pressable>

                  {!!scheduledTime && (
                    <Pressable
                      onPress={() => handleTimeChange('')}
                      style={[
                        styles.pillBtn,
                        { backgroundColor: colors.bgSurface, borderColor: colors.border },
                      ]}
                    >
                      <Ionicons name="close" size={15} color={colors.textSecondary} />
                    </Pressable>
                  )}
                </View>
              </View>
            )}

            {pickerMode && (
              <View>
                <DateTimePicker
                  value={
                    pickerMode === 'time'
                      ? parseTimeToDate(scheduledTime || '09:00')
                      : pickerMode === 'endDate'
                        ? parseDateKey(durationEndDate)
                        : parseDateKey(scheduledDate)
                  }
                  mode={pickerMode === 'time' ? 'time' : 'date'}
                  display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                  onChange={handleNativePicker}
                />
                {Platform.OS === 'ios' && (
                  <Pressable
                    onPress={() => setPickerMode(null)}
                    style={[styles.pillBtn, { alignSelf: 'flex-end' }]}
                  >
                    <Text style={{ color: colors.accent, fontWeight: '600' }}>Done</Text>
                  </Pressable>
                )}
              </View>
            )}

            {/* Timed Reminder Section */}
            <View
              style={[
                styles.box,
                { backgroundColor: colors.bgSurface, borderColor: colors.border },
              ]}
            >
              <View style={styles.reminderRow}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={[styles.boxTitle, { color: colors.textPrimary }]}>
                    Reminder notification
                  </Text>
                  <Text style={[styles.boxSub, { color: colors.textSecondary }]}>
                    {reminderEnabled && scheduledTime
                      ? kind === 'daily'
                        ? 'Alerts daily unless already completed'
                        : 'Alerts you before this item is due'
                      : 'Set a time to get a reminder'}
                  </Text>
                </View>
                <Pressable
                  onPress={handleToggleReminder}
                  style={[
                    styles.pillBtn,
                    {
                      backgroundColor: reminderEnabled
                        ? colors.accentStrong
                        : colors.bgSurface2,
                      borderColor: reminderEnabled ? colors.accentStrong : colors.border,
                    },
                  ]}
                >
                  <Ionicons
                    name={
                      reminderEnabled
                        ? 'notifications-outline'
                        : 'notifications-off-outline'
                    }
                    size={14}
                    color={reminderEnabled ? '#ffffff' : colors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.pillText,
                      { color: reminderEnabled ? '#ffffff' : colors.textSecondary },
                    ]}
                  >
                    {reminderEnabled ? 'On' : 'Off'}
                  </Text>
                </Pressable>
              </View>

              {reminderEnabled && (
                <View style={styles.fieldGroup}>
                  <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                    Remind me
                  </Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.chipRow}
                  >
                    {REMINDER_LEAD_OPTIONS.map((opt) => {
                      const active = reminderLead === opt.value;
                      return (
                        <Pressable
                          key={opt.value}
                          onPress={() => setReminderLead(opt.value)}
                          style={[
                            styles.pillBtn,
                            {
                              backgroundColor: active
                                ? colors.accentStrong
                                : colors.bgSurface2,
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
                            {opt.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </View>
              )}
            </View>

            {/* Custom Interval Details (for non-daily Routines) */}
            {kind === 'recurring' && (
              <View
                style={[
                  styles.box,
                  { backgroundColor: colors.bgSurface, borderColor: colors.border },
                ]}
              >
                <View style={styles.fieldGroup}>
                  <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                    Custom interval
                  </Text>
                  <View style={styles.stepperRow}>
                    <Text style={{ fontSize: 13, color: colors.textSecondary }}>Every</Text>
                    <TextInput
                      style={[
                        styles.numInput,
                        { backgroundColor: colors.bgSurface2, color: colors.textPrimary },
                      ]}
                      keyboardType="number-pad"
                      value={intervalValue}
                      onChangeText={setIntervalValue}
                    />
                    <View
                      style={[
                        styles.segmented,
                        { backgroundColor: colors.bgSurface2, flex: 1 },
                      ]}
                    >
                      {(['days', 'weeks'] as IntervalUnit[]).map((u) => {
                        const active = intervalUnit === u;
                        return (
                          <Pressable
                            key={u}
                            onPress={() => setIntervalUnit(u)}
                            style={[
                              styles.segBtn,
                              active && { backgroundColor: colors.bgSurface },
                            ]}
                          >
                            <Text
                              style={[
                                styles.segText,
                                {
                                  color: active
                                    ? colors.textPrimary
                                    : colors.textSecondary,
                                },
                              ]}
                            >
                              {u === 'days'
                                ? numericInterval === 1
                                  ? 'Day'
                                  : 'Days'
                                : numericInterval === 1
                                  ? 'Week'
                                  : 'Weeks'}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                    Next routine schedules
                  </Text>
                  <View style={[styles.segmented, { backgroundColor: colors.bgSurface2 }]}>
                    {(
                      [
                        { id: 'fixed', label: 'Fixed days' },
                        { id: 'after_completion', label: 'After I finish' },
                      ] as const
                    ).map((m) => {
                      const active = mode === m.id;
                      return (
                        <Pressable
                          key={m.id}
                          onPress={() => setMode(m.id)}
                          style={[
                            styles.segBtn,
                            active && { backgroundColor: colors.bgSurface },
                          ]}
                        >
                          <Text
                            style={[
                              styles.segText,
                              { color: active ? colors.textPrimary : colors.textSecondary },
                            ]}
                          >
                            {m.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                    For how long
                  </Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.chipRow}
                  >
                    {(
                      [
                        { id: 'forever', label: 'Forever' },
                        { id: 'days', label: 'Set days' },
                        { id: 'occurrences', label: 'Set times' },
                        { id: 'until_date', label: 'Until date' },
                      ] as const
                    ).map((d) => {
                      const active = durationType === d.id;
                      return (
                        <Pressable
                          key={d.id}
                          onPress={() => setDurationType(d.id)}
                          style={[
                            styles.pillBtn,
                            {
                              backgroundColor: active
                                ? colors.accentStrong
                                : colors.bgSurface2,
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
                            {d.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>

                  {durationType === 'days' && (
                    <View style={styles.stepperRow}>
                      <Text style={{ fontSize: 13, color: colors.textSecondary }}>For</Text>
                      <TextInput
                        style={[
                          styles.numInput,
                          {
                            backgroundColor: colors.bgSurface2,
                            color: colors.textPrimary,
                          },
                        ]}
                        keyboardType="number-pad"
                        value={durationDays}
                        onChangeText={setDurationDays}
                      />
                      <Text style={{ fontSize: 13, color: colors.textSecondary }}>days</Text>
                    </View>
                  )}

                  {durationType === 'occurrences' && (
                    <View style={styles.stepperRow}>
                      <Text style={{ fontSize: 13, color: colors.textSecondary }}>
                        Repeat
                      </Text>
                      <TextInput
                        style={[
                          styles.numInput,
                          {
                            backgroundColor: colors.bgSurface2,
                            color: colors.textPrimary,
                          },
                        ]}
                        keyboardType="number-pad"
                        value={durationOccurrences}
                        onChangeText={setDurationOccurrences}
                      />
                      <Text style={{ fontSize: 13, color: colors.textSecondary }}>
                        times
                      </Text>
                    </View>
                  )}

                  {durationType === 'until_date' && (
                    <Pressable
                      onPress={() => setPickerMode('endDate')}
                      style={[styles.pickerBtn, { backgroundColor: colors.bgSurface2 }]}
                    >
                      <Ionicons
                        name="calendar-outline"
                        size={16}
                        color={colors.textSecondary}
                      />
                      <Text style={[styles.pickerText, { color: colors.textPrimary }]}>
                        Until {durationEndDate}
                      </Text>
                    </Pressable>
                  )}
                </View>

                <View
                  style={[
                    styles.previewCallout,
                    { backgroundColor: colors.accentSoftTint },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 12.5,
                      color:
                        colors.mode === 'dark' ? colors.accent : colors.accentStrong,
                    }}
                  >
                    {formatRecurrenceSummary(previewRule)} · starts{' '}
                    {formatHumanDateFull(scheduledDate, todayKey)}
                  </Text>
                </View>
              </View>
            )}

            {/* Notes */}
            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Notes</Text>
              <TextInput
                style={[
                  styles.textInput,
                  { backgroundColor: colors.bgSurface2, color: colors.textPrimary },
                ]}
                placeholder="Optional note..."
                placeholderTextColor={colors.textMuted}
                value={notes}
                onChangeText={setNotes}
              />
            </View>

            {/* Category Group */}
            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Group</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipRow}
              >
                {DEFAULT_CATEGORIES.map((cat) => {
                  const active = category === cat;
                  return (
                    <Pressable
                      key={cat}
                      onPress={() => setCategory(cat)}
                      style={[
                        styles.pillBtn,
                        {
                          backgroundColor: active
                            ? colors.accentStrong
                            : colors.bgSurface,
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
                        {cat}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          </ScrollView>

          {/* Footer */}
          <View
            style={[
              styles.footer,
              { backgroundColor: colors.bgSurface, borderTopColor: colors.border },
            ]}
          >
            {isEditing && onDelete && initialTask && (
              <Pressable
                onPress={() => onDelete(initialTask.id)}
                style={[
                  styles.dangerBtn,
                  { backgroundColor: colors.dangerSoft, borderColor: colors.danger },
                ]}
                accessibilityLabel="Delete task"
              >
                <Ionicons name="trash-outline" size={18} color={colors.danger} />
              </Pressable>
            )}

            {isEditing &&
              initialTask?.kind === 'recurring' &&
              !initialTask.completed &&
              onSkip && (
                <Pressable
                  onPress={() => {
                    onSkip(initialTask);
                    onClose();
                  }}
                  style={[
                    styles.secondaryBtn,
                    { backgroundColor: colors.bgSurface2, borderColor: colors.border },
                  ]}
                >
                  <Ionicons
                    name="play-skip-forward-outline"
                    size={15}
                    color={colors.textPrimary}
                  />
                  <Text style={[styles.secondaryText, { color: colors.textPrimary }]}>
                    Skip once
                  </Text>
                </Pressable>
              )}

            <Pressable
              onPress={handleSubmit}
              style={[
                styles.primaryBtn,
                {
                  backgroundColor: colors.accentStrong,
                  opacity: title.trim() ? 1 : 0.5,
                },
              ]}
            >
              <Text style={styles.primaryText}>
                {isEditing ? 'Save' : isRoutine ? 'Add routine' : 'Add task'}
              </Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '90%',
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderTopWidth: 1,
    overflow: 'hidden',
  },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bodyScroll: {
    flexGrow: 0,
  },
  bodyContent: {
    padding: 18,
    gap: 14,
  },
  fieldGroup: {
    gap: 7,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  textInput: {
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14.5,
  },
  segmented: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 14,
    gap: 4,
  },
  segBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 10,
  },
  segText: {
    fontSize: 13,
    fontWeight: '600',
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  chipRow: {
    gap: 7,
  },
  pillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  pillText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  row2: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 13,
    paddingVertical: 11,
    borderRadius: 14,
  },
  pickerText: {
    fontSize: 13.5,
    fontWeight: '500',
  },
  box: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  reminderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  boxTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  boxSub: {
    fontSize: 12,
    marginTop: 2,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  numInput: {
    width: 64,
    borderRadius: 12,
    paddingVertical: 9,
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '600',
  },
  previewCallout: {
    padding: 10,
    borderRadius: 12,
  },
  footer: {
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 22,
    borderTopWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dangerBtn: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 999,
    borderWidth: 1,
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 999,
    borderWidth: 1,
  },
  secondaryText: {
    fontSize: 13,
    fontWeight: '600',
  },
  primaryBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 999,
    alignItems: 'center',
  },
  primaryText: {
    color: '#ffffff',
    fontSize: 14.5,
    fontWeight: '600',
  },
});
