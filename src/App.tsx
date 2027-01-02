import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  BackHandler,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import {
  SafeAreaProvider,
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { CapacitorMigrator } from './components/CapacitorMigrator';
import { RoutinesView } from './components/RoutinesView';
import { ScheduleView } from './components/ScheduleView';
import { SettingsView } from './components/SettingsView';
import { TaskModal } from './components/TaskModal';
import { TasksView } from './components/TasksView';
import { TodayView } from './components/TodayView';
import { getThemePalette } from './theme/colors';
import {
  ActiveTab,
  AppSettings,
  DateKey,
  Priority,
  Task,
  TaskKind,
} from './types/todo';
import {
  computeDailyStreak,
  getDailyCompletedDates,
  isDailyCompletedOn,
  toggleDailyCompletion,
} from './utils/daily';
import { triggerHaptic } from './utils/haptics';
import {
  computeNotificationPlans,
  syncTaskNotifications,
} from './utils/notifications';
import {
  getNextSortOrderForPriority,
  reorderSubsetWithinPriority,
} from './utils/ordering';
import {
  completeTaskForDate,
  formatDateKey,
  parseDateKey,
  skipRecurringOccurrence,
  undoTaskCompletion,
} from './utils/recurrence';
import {
  DEFAULT_SETTINGS,
  createSampleTasks,
  hasCompletedCapacitorMigration,
  loadSettings,
  loadTasks,
  saveSettings,
  saveTasks,
} from './utils/storage';

interface ToastState {
  message: string;
  undoSnapshot?: Task[];
}

function PulseTodoShell() {
  const insets = useSafeAreaInsets();
  const [hydrated, setHydrated] = useState(false);
  const [runMigration, setRunMigration] = useState(false);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [activeTab, setActiveTab] = useState<ActiveTab>('today');
  const [searchOpen, setSearchOpen] = useState(false);
  const [navHistory, setNavHistory] = useState<ActiveTab[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [defaultModalDate, setDefaultModalDate] = useState<DateKey | undefined>(
    undefined
  );
  const [defaultModalKind, setDefaultModalKind] = useState<TaskKind>('one-time');
  const [toast, setToast] = useState<ToastState | null>(null);
  const [todayKey, setTodayKey] = useState<DateKey>(() => formatDateKey(new Date()));

  const colors = getThemePalette(settings.theme);

  const navStateRef = useRef({ activeTab, navHistory, modalOpen, searchOpen });
  navStateRef.current = { activeTab, navHistory, modalOpen, searchOpen };

  // Initial AsyncStorage hydration + check whether one-time Capacitor migration should run
  useEffect(() => {
    let active = true;
    void (async () => {
      const [{ tasks: loadedTasks }, loadedSettings, migrated] = await Promise.all([
        loadTasks(),
        loadSettings(),
        hasCompletedCapacitorMigration(),
      ]);
      if (!active) return;
      setTasks(loadedTasks);
      setSettings(loadedSettings);
      setHydrated(true);
      if (!migrated) {
        setRunMigration(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Refresh todayKey & rolling notifications whenever app returns to foreground
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        setTodayKey(formatDateKey(new Date()));
      }
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    void saveTasks(tasks);
  }, [tasks, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    void saveSettings(settings);
  }, [settings, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    void syncTaskNotifications(tasks, settings.notificationsEnabled);
  }, [tasks, settings.notificationsEnabled, todayKey, hydrated]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  const scheduledReminderCount = useMemo(
    () => (settings.notificationsEnabled ? computeNotificationPlans(tasks).length : 0),
    [tasks, settings.notificationsEnabled, todayKey]
  );

  const showToast = useCallback((message: string, undoSnapshot?: Task[]) => {
    setToast({ message, undoSnapshot });
  }, []);

  const closeModal = useCallback(() => {
    setModalOpen(false);
    setEditingTask(null);
    setDefaultModalDate(undefined);
    setDefaultModalKind('one-time');
  }, []);

  const handleBack = useCallback((): boolean => {
    const {
      modalOpen: isModalOpen,
      searchOpen: isSearchOpen,
      navHistory: history,
      activeTab: currentTab,
    } = navStateRef.current;

    if (isModalOpen) {
      closeModal();
      return true;
    }

    if (isSearchOpen) {
      setSearchOpen(false);
      return true;
    }

    if (history.length > 0) {
      const prevTab = history[history.length - 1];
      setNavHistory(history.slice(0, -1));
      setActiveTab(prevTab);
      return true;
    }

    if (currentTab !== 'today') {
      setActiveTab('today');
      return true;
    }

    return false;
  }, [closeModal]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', handleBack);
    return () => sub.remove();
  }, [handleBack]);

  const navigateToTab = (nextTab: ActiveTab) => {
    const current = navStateRef.current.activeTab;
    setSearchOpen(false);
    if (nextTab === current) return;

    void triggerHaptic('tap', settings.hapticsEnabled);
    setNavHistory((prev) => [...prev, current]);
    setActiveTab(nextTab);
  };

  const toggleSearch = () => {
    void triggerHaptic('tap', settings.hapticsEnabled);
    setSearchOpen((prev) => !prev);
  };

  const updateSettings = (patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  const handleMigrationFinished = (payload: {
    migratedTasks?: Task[];
    migratedSettings?: Partial<AppSettings>;
  }) => {
    setRunMigration(false);
    if (payload.migratedSettings) {
      setSettings((prev) => ({ ...prev, ...payload.migratedSettings }));
    }
    if (payload.migratedTasks && payload.migratedTasks.length > 0) {
      setTasks(payload.migratedTasks);
      showToast(`Imported ${payload.migratedTasks.length} tasks from previous app`);
    }
  };

  const handleCompleteTask = (task: Task) => {
    void triggerHaptic('complete', settings.hapticsEnabled);
    const snapshot = tasks;
    const updated = completeTaskForDate(task, todayKey);
    setTasks((prev) => prev.map((t) => (t.id === task.id ? updated : t)));

    if (task.kind === 'recurring') {
      const msg = updated.completed
        ? `Finished "${task.title}"`
        : `"${task.title}" done · next ${updated.scheduledDate}`;
      showToast(msg, snapshot);
    } else {
      showToast(`Done: "${task.title}"`, snapshot);
    }
  };

  const handleToggleDaily = (task: Task) => {
    const wasDone = isDailyCompletedOn(task, todayKey);
    void triggerHaptic(wasDone ? 'tap' : 'complete', settings.hapticsEnabled);
    const snapshot = tasks;
    const updated = toggleDailyCompletion(task, todayKey);
    setTasks((prev) => prev.map((t) => (t.id === task.id ? updated : t)));

    if (wasDone) {
      showToast(`Unchecked "${task.title}"`);
    } else {
      const streak = computeDailyStreak(getDailyCompletedDates(updated), todayKey).current;
      const streakSuffix = streak >= 2 ? ` · ${streak}d streak` : '';
      showToast(`Done: "${task.title}"${streakSuffix}`, snapshot);
    }
  };

  const handleUndoTask = (task: Task) => {
    void triggerHaptic('tap', settings.hapticsEnabled);
    const updated = undoTaskCompletion(task, todayKey);
    setTasks((prev) => prev.map((t) => (t.id === task.id ? updated : t)));
    showToast(`Restored "${task.title}"`);
  };

  const handleSkipTask = (task: Task) => {
    void triggerHaptic('tap', settings.hapticsEnabled);
    const snapshot = tasks;
    const updated = skipRecurringOccurrence(task, todayKey);
    setTasks((prev) => prev.map((t) => (t.id === task.id ? updated : t)));
    showToast(
      updated.completed
        ? `Skipped final "${task.title}"`
        : `Skipped "${task.title}" · next ${updated.scheduledDate}`,
      snapshot
    );
  };

  const handleRescheduleToday = (task: Task) => {
    void triggerHaptic('tap', settings.hapticsEnabled);
    setTasks((prev) =>
      prev.map((t) => (t.id === task.id ? { ...t, scheduledDate: todayKey } : t))
    );
    showToast(`Moved "${task.title}" to today`);
  };

  const handleRescheduleAllOverdue = () => {
    void triggerHaptic('tap', settings.hapticsEnabled);
    const snapshot = tasks;
    setTasks((prev) =>
      prev.map((t) =>
        t.kind === 'one-time' && !t.completed && t.scheduledDate < todayKey
          ? { ...t, scheduledDate: todayKey }
          : t
      )
    );
    showToast('Moved overdue tasks to today', snapshot);
  };

  const handleReorderPriority = (priority: Priority, orderedIds: string[]) => {
    void triggerHaptic('drag', settings.hapticsEnabled);
    setTasks((prev) => reorderSubsetWithinPriority(prev, priority, orderedIds));
  };

  const handleSaveTask = (saved: Task) => {
    void triggerHaptic('tap', settings.hapticsEnabled);
    setTasks((prev) => {
      const existing = prev.find((t) => t.id === saved.id);
      if (!existing) {
        const nextOrder = getNextSortOrderForPriority(prev, saved.priority);
        return [{ ...saved, sortOrder: nextOrder }, ...prev];
      }
      const nextOrder =
        existing.priority !== saved.priority || existing.sortOrder === undefined
          ? getNextSortOrderForPriority(prev, saved.priority)
          : existing.sortOrder;

      return prev.map((t) => (t.id === saved.id ? { ...saved, sortOrder: nextOrder } : t));
    });
    closeModal();
  };

  const handleDeleteTask = (taskId: string) => {
    void triggerHaptic('warning', settings.hapticsEnabled);
    const snapshot = tasks;
    const removed = tasks.find((t) => t.id === taskId);
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
    closeModal();
    if (removed) {
      showToast(`Deleted "${removed.title}"`, snapshot);
    }
  };

  const openCreateModal = (date?: DateKey, kindOverride?: TaskKind) => {
    void triggerHaptic('tap', settings.hapticsEnabled);
    setEditingTask(null);
    setDefaultModalDate(date ?? todayKey);
    setDefaultModalKind(
      kindOverride ?? (activeTab === 'routines' ? 'daily' : 'one-time')
    );
    setModalOpen(true);
  };

  const openEditModal = (task: Task) => {
    setEditingTask(task);
    setDefaultModalDate(undefined);
    setDefaultModalKind(task.kind);
    setModalOpen(true);
  };

  const formattedDateShort = parseDateKey(todayKey).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  const headerTitle = searchOpen
    ? 'Search'
    : activeTab === 'today'
      ? 'Tasks'
      : activeTab === 'routines'
        ? 'Routines'
        : activeTab === 'schedule'
          ? 'Schedule'
          : 'Settings';

  const headerSubtitle = searchOpen
    ? 'Filter active, routines, and completed items'
    : activeTab === 'today'
      ? 'One-time tasks for today and overdue'
      : activeTab === 'routines'
        ? 'Everyday habits and repeating rhythms'
        : activeTab === 'schedule'
          ? 'Plan upcoming one-time tasks and dates'
          : 'Reminders, theme, haptics, and backups';

  const canGoBackInUi = searchOpen || navHistory.length > 0 || activeTab !== 'today';

  if (!hydrated) {
    return (
      <SafeAreaView style={[styles.loadingRoot, { backgroundColor: colors.bgApp }]}>
        <ActivityIndicator size="small" color={colors.accent} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={[styles.safeRoot, { backgroundColor: colors.bgApp }]}
      edges={['top', 'left', 'right']}
    >
      <StatusBar style={settings.theme === 'dark' ? 'light' : 'dark'} />

      {/* One-time hidden WebView reader to auto-migrate legacy Capacitor tasks */}
      <CapacitorMigrator active={runMigration} onFinished={handleMigrationFinished} />

      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <View style={styles.headerLeftGroup}>
            {canGoBackInUi && (
              <Pressable
                onPress={handleBack}
                style={[
                  styles.smallIconBtn,
                  { backgroundColor: colors.bgSurface, borderColor: colors.border },
                ]}
                accessibilityLabel="Go back"
              >
                <Ionicons name="arrow-back" size={16} color={colors.textSecondary} />
              </Pressable>
            )}
            <View style={[styles.brandPill, { backgroundColor: colors.accentSoft }]}>
              <Ionicons
                name="leaf-outline"
                size={13}
                color={colors.mode === 'dark' ? colors.accent : colors.accentStrong}
              />
              <Text
                style={[
                  styles.brandText,
                  { color: colors.mode === 'dark' ? colors.accent : colors.accentStrong },
                ]}
              >
                to do
              </Text>
            </View>
          </View>

          <View style={styles.headerRightGroup}>
            {activeTab !== 'settings' && (
              <Pressable
                onPress={toggleSearch}
                style={[
                  styles.iconBtn,
                  {
                    backgroundColor: searchOpen ? colors.accent : colors.bgSurface,
                    borderColor: searchOpen ? colors.accent : colors.border,
                  },
                ]}
                accessibilityLabel={searchOpen ? 'Close search' : 'Search tasks'}
              >
                <Ionicons
                  name="search-outline"
                  size={18}
                  color={searchOpen ? '#ffffff' : colors.textSecondary}
                />
              </Pressable>
            )}

            <Pressable
              onPress={() =>
                activeTab === 'settings' ? handleBack() : navigateToTab('settings')
              }
              style={[
                styles.iconBtn,
                {
                  backgroundColor:
                    activeTab === 'settings' ? colors.accent : colors.bgSurface,
                  borderColor:
                    activeTab === 'settings' ? colors.accent : colors.border,
                },
              ]}
              accessibilityLabel={activeTab === 'settings' ? 'Back' : 'Settings'}
            >
              <Ionicons
                name={activeTab === 'settings' ? 'arrow-back' : 'options-outline'}
                size={18}
                color={activeTab === 'settings' ? '#ffffff' : colors.textSecondary}
              />
            </Pressable>
          </View>
        </View>

        <View>
          <View style={styles.titleRow}>
            <Text style={[styles.title, { color: colors.textPrimary }]}>
              {headerTitle}
            </Text>
            <Text style={[styles.dateText, { color: colors.textSecondary }]}>
              {formattedDateShort}
            </Text>
          </View>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            {headerSubtitle}
          </Text>
        </View>
      </View>

      {/* Main Content */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: 120 + insets.bottom },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {searchOpen ? (
          <TasksView
            tasks={tasks}
            todayKey={todayKey}
            colors={colors}
            onComplete={handleCompleteTask}
            onUndo={handleUndoTask}
            onToggleDaily={handleToggleDaily}
            onReorderPriority={handleReorderPriority}
            onEdit={openEditModal}
          />
        ) : (
          <>
            {activeTab === 'today' && (
              <TodayView
                tasks={tasks}
                todayKey={todayKey}
                colors={colors}
                onComplete={handleCompleteTask}
                onUndo={handleUndoTask}
                onRescheduleToday={handleRescheduleToday}
                onRescheduleAllOverdue={handleRescheduleAllOverdue}
                onReorderPriority={handleReorderPriority}
                onEdit={openEditModal}
                onCreateNew={(date) => openCreateModal(date, 'one-time')}
                onOpenSchedule={() => navigateToTab('schedule')}
              />
            )}

            {activeTab === 'routines' && (
              <RoutinesView
                tasks={tasks}
                todayKey={todayKey}
                colors={colors}
                onToggleDaily={handleToggleDaily}
                onCompleteRecurring={handleCompleteTask}
                onUndoRecurring={handleUndoTask}
                onSkipRecurring={handleSkipTask}
                onEdit={openEditModal}
                onCreateRoutine={() => openCreateModal(todayKey, 'daily')}
              />
            )}

            {activeTab === 'schedule' && (
              <ScheduleView
                tasks={tasks}
                todayKey={todayKey}
                colors={colors}
                onComplete={handleCompleteTask}
                onReorderPriority={handleReorderPriority}
                onEdit={openEditModal}
                onScheduleOnDate={(d) => openCreateModal(d, 'one-time')}
              />
            )}

            {activeTab === 'settings' && (
              <SettingsView
                settings={settings}
                realTodayKey={todayKey}
                tasks={tasks}
                colors={colors}
                scheduledReminderCount={scheduledReminderCount}
                onUpdateSettings={updateSettings}
                onResetSamples={() => {
                  setTasks(createSampleTasks(todayKey));
                  showToast('Loaded sample tasks');
                }}
                onClearAll={() => {
                  const snapshot = tasks;
                  setTasks([]);
                  showToast('Cleared all tasks', snapshot);
                }}
                onImportTasks={(imported) => {
                  setTasks(imported);
                  showToast(`Imported ${imported.length} tasks`);
                }}
                onNotifyToast={(msg) => showToast(msg)}
              />
            )}
          </>
        )}
      </ScrollView>

      {/* Toast Banner */}
      {toast && (
        <View
          style={[
            styles.toast,
            {
              backgroundColor: colors.textPrimary,
              bottom: (activeTab === 'settings' ? 24 : 94) + insets.bottom,
            },
          ]}
        >
          <Text
            style={[styles.toastText, { color: colors.bgApp }]}
            numberOfLines={2}
          >
            {toast.message}
          </Text>
          {toast.undoSnapshot && (
            <Pressable
              onPress={() => {
                setTasks(toast.undoSnapshot!);
                setToast(null);
              }}
              hitSlop={8}
            >
              <Text style={[styles.toastUndo, { color: colors.accentSoft }]}>Undo</Text>
            </Pressable>
          )}
        </View>
      )}

      {/* Floating 3-Tab Bottom Dock + FAB */}
      {activeTab !== 'settings' && (
        <View
          style={[styles.dockWrapper, { paddingBottom: Math.max(16, insets.bottom + 8) }]}
          pointerEvents="box-none"
        >
          <View
            style={[
              styles.bottomPill,
              { backgroundColor: colors.bgDock, borderColor: colors.border },
            ]}
          >
            {(
              [
                { id: 'today', label: 'Tasks', icon: 'checkbox-outline' },
                { id: 'routines', label: 'Routines', icon: 'repeat' },
                { id: 'schedule', label: 'Schedule', icon: 'calendar-outline' },
              ] as const
            ).map((item) => {
              const active = !searchOpen && activeTab === item.id;
              return (
                <Pressable
                  key={item.id}
                  onPress={() => navigateToTab(item.id)}
                  style={[
                    styles.navItem,
                    active && { backgroundColor: colors.accent },
                  ]}
                >
                  <Ionicons
                    name={item.icon}
                    size={16}
                    color={active ? '#ffffff' : colors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.navText,
                      { color: active ? '#ffffff' : colors.textSecondary },
                    ]}
                  >
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Pressable
            onPress={() => openCreateModal()}
            style={({ pressed }) => [
              styles.fab,
              {
                backgroundColor: colors.accentStrong,
                transform: [{ scale: pressed ? 0.92 : 1 }],
              },
            ]}
            accessibilityLabel={activeTab === 'routines' ? 'New routine' : 'New task'}
          >
            <Ionicons name="add" size={28} color="#ffffff" />
          </Pressable>
        </View>
      )}

      {modalOpen && (
        <TaskModal
          visible={modalOpen}
          todayKey={todayKey}
          colors={colors}
          initialTask={editingTask}
          defaultDate={defaultModalDate}
          defaultKind={defaultModalKind}
          onClose={closeModal}
          onSave={handleSaveTask}
          onDelete={handleDeleteTask}
          onSkip={handleSkipTask}
        />
      )}
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <PulseTodoShell />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loadingRoot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  safeRoot: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 10,
    gap: 10,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerLeftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerRightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  brandText: {
    fontSize: 12,
    fontWeight: '700',
  },
  smallIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 12,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  dateText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  subtitle: {
    marginTop: 2,
    fontSize: 13,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 6,
  },
  toast: {
    position: 'absolute',
    left: 18,
    right: 18,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
  },
  toastText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '500',
  },
  toastUndo: {
    fontSize: 13,
    fontWeight: '700',
  },
  dockWrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 16,
    paddingTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  bottomPill: {
    flex: 1,
    maxWidth: 318,
    flexDirection: 'row',
    padding: 5,
    borderRadius: 999,
    borderWidth: 1,
    gap: 4,
    elevation: 10,
    shadowColor: '#24201c',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 18,
  },
  navItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: 999,
  },
  navText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  fab: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 10,
    shadowColor: '#325c44',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 14,
  },
});
