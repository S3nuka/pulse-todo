import { useEffect, useRef, useState } from 'react';
import { Capacitor, PluginListenerHandle } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';
import {
  ArrowLeft,
  CalendarDays,
  CheckSquare,
  Leaf,
  Plus,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { ScheduleView } from './components/ScheduleView';
import { SettingsView } from './components/SettingsView';
import { TaskModal } from './components/TaskModal';
import { TasksView } from './components/TasksView';
import { TodayView } from './components/TodayView';
import { ActiveTab, AppSettings, DateKey, Priority, Task } from './types/todo';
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
  createSampleTasks,
  loadSettings,
  loadTasks,
  saveSettings,
  saveTasks,
} from './utils/storage';

interface ToastState {
  message: string;
  undoSnapshot?: Task[];
}

export function App() {
  const [tasks, setTasks] = useState<Task[]>(() => loadTasks());
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [activeTab, setActiveTab] = useState<ActiveTab>('today');
  const [searchOpen, setSearchOpen] = useState(false);
  const [navHistory, setNavHistory] = useState<ActiveTab[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [defaultModalDate, setDefaultModalDate] = useState<DateKey | undefined>(undefined);
  const [toast, setToast] = useState<ToastState | null>(null);

  const todayKey = formatDateKey(new Date());

  const navStateRef = useRef({ activeTab, navHistory, modalOpen, searchOpen });
  navStateRef.current = { activeTab, navHistory, modalOpen, searchOpen };

  useEffect(() => {
    saveTasks(tasks);
  }, [tasks]);

  useEffect(() => {
    saveSettings(settings);
    document.documentElement.setAttribute('data-theme', settings.theme);
  }, [settings]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const closeModal = () => {
    setModalOpen(false);
    setEditingTask(null);
    setDefaultModalDate(undefined);
  };

  const navigateToTab = (nextTab: ActiveTab) => {
    const current = navStateRef.current.activeTab;
    setSearchOpen(false);
    if (nextTab === current) return;

    setNavHistory((prev) => [...prev, current]);
    setActiveTab(nextTab);

    if (!Capacitor.isNativePlatform()) {
      window.history.pushState({ tab: nextTab }, '');
    }
  };

  const toggleSearch = () => {
    if (searchOpen) {
      setSearchOpen(false);
      return;
    }
    setSearchOpen(true);
    if (!Capacitor.isNativePlatform()) {
      window.history.pushState({ search: true }, '');
    }
  };

  const handleBack = (): boolean => {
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
  };

  const handleBackRef = useRef(handleBack);
  handleBackRef.current = handleBack;

  useEffect(() => {
    let listenerHandle: PluginListenerHandle | undefined;
    let cancelled = false;

    if (Capacitor.isNativePlatform()) {
      CapacitorApp.addListener('backButton', () => {
        const handled = handleBackRef.current();
        if (!handled) {
          void CapacitorApp.exitApp();
        }
      }).then((handle) => {
        if (cancelled) {
          void handle.remove();
        } else {
          listenerHandle = handle;
        }
      });

      return () => {
        cancelled = true;
        if (listenerHandle) {
          void listenerHandle.remove();
        }
      };
    }

    const onPopState = () => {
      handleBackRef.current();
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const updateSettings = (patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  const showToast = (message: string, undoSnapshot?: Task[]) => {
    setToast({ message, undoSnapshot });
  };

  const handleCompleteTask = (task: Task) => {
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

  const handleUndoTask = (task: Task) => {
    const updated = undoTaskCompletion(task, todayKey);
    setTasks((prev) => prev.map((t) => (t.id === task.id ? updated : t)));
    showToast(`Restored "${task.title}"`);
  };

  const handleSkipTask = (task: Task) => {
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
    setTasks((prev) =>
      prev.map((t) => (t.id === task.id ? { ...t, scheduledDate: todayKey } : t))
    );
    showToast(`Moved "${task.title}" to today`);
  };

  const handleRescheduleAllOverdue = () => {
    const snapshot = tasks;
    setTasks((prev) =>
      prev.map((t) =>
        !t.completed && t.scheduledDate < todayKey ? { ...t, scheduledDate: todayKey } : t
      )
    );
    showToast('Moved overdue tasks to today', snapshot);
  };

  const handleReorderPriority = (priority: Priority, orderedIds: string[]) => {
    setTasks((prev) => reorderSubsetWithinPriority(prev, priority, orderedIds));
  };

  const handleSaveTask = (saved: Task) => {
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
    const snapshot = tasks;
    const removed = tasks.find((t) => t.id === taskId);
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
    closeModal();
    if (removed) {
      showToast(`Deleted "${removed.title}"`, snapshot);
    }
  };

  const openCreateModal = (date?: DateKey) => {
    setEditingTask(null);
    setDefaultModalDate(date ?? todayKey);
    setModalOpen(true);
    if (!Capacitor.isNativePlatform()) {
      window.history.pushState({ modal: true }, '');
    }
  };

  const openEditModal = (task: Task) => {
    setEditingTask(task);
    setDefaultModalDate(undefined);
    setModalOpen(true);
    if (!Capacitor.isNativePlatform()) {
      window.history.pushState({ modal: true }, '');
    }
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
      : activeTab === 'schedule'
        ? 'Schedule'
        : 'Settings';

  const headerSubtitle = searchOpen
    ? 'Filter active, repeating, and done tasks'
    : activeTab === 'today'
      ? 'Today first, followed by upcoming due dates'
      : activeTab === 'schedule'
        ? 'Plan upcoming days and repeating rhythms'
        : 'Theme and local task backups';

  const canGoBackInUi = searchOpen || navHistory.length > 0 || activeTab !== 'today';

  return (
    <div className="app-stage">
      <div className="app-shell">
        <div className="ambient-glow ambient-glow-1" />
        <div className="ambient-glow ambient-glow-2" />

        <header className="app-header">
          <div className="header-top-row">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {canGoBackInUi && (
                <button
                  type="button"
                  className="icon-btn"
                  style={{ width: 34, height: 34 }}
                  aria-label="Go back"
                  onClick={() => handleBack()}
                >
                  <ArrowLeft size={16} />
                </button>
              )}
              <span className="brand-pill">
                <Leaf size={13} />
                to do
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {activeTab !== 'settings' && (
                <button
                  type="button"
                  className={`icon-btn ${searchOpen ? 'active' : ''}`}
                  aria-label={searchOpen ? 'Close search' : 'Search tasks'}
                  onClick={toggleSearch}
                >
                  <Search size={17} />
                </button>
              )}

              <button
                type="button"
                className={`icon-btn ${activeTab === 'settings' ? 'active' : ''}`}
                aria-label={activeTab === 'settings' ? 'Back' : 'Settings'}
                onClick={() =>
                  activeTab === 'settings' ? handleBack() : navigateToTab('settings')
                }
              >
                {activeTab === 'settings' ? (
                  <ArrowLeft size={18} />
                ) : (
                  <SlidersHorizontal size={17} />
                )}
              </button>
            </div>
          </div>

          <div>
            <div className="header-title-row">
              <h1>{headerTitle}</h1>
              <span className="header-date">{formattedDateShort}</span>
            </div>
            <p className="header-subtitle">{headerSubtitle}</p>
          </div>
        </header>

        <main className="app-content">
          {searchOpen ? (
            <TasksView
              tasks={tasks}
              todayKey={todayKey}
              onComplete={handleCompleteTask}
              onUndo={handleUndoTask}
              onReorderPriority={handleReorderPriority}
              onEdit={openEditModal}
            />
          ) : (
            <>
              {activeTab === 'today' && (
                <TodayView
                  tasks={tasks}
                  todayKey={todayKey}
                  onComplete={handleCompleteTask}
                  onUndo={handleUndoTask}
                  onRescheduleToday={handleRescheduleToday}
                  onRescheduleAllOverdue={handleRescheduleAllOverdue}
                  onReorderPriority={handleReorderPriority}
                  onEdit={openEditModal}
                  onCreateNew={(date) => openCreateModal(date)}
                />
              )}

              {activeTab === 'schedule' && (
                <ScheduleView
                  tasks={tasks}
                  todayKey={todayKey}
                  onComplete={handleCompleteTask}
                  onReorderPriority={handleReorderPriority}
                  onEdit={openEditModal}
                  onScheduleOnDate={(d) => openCreateModal(d)}
                />
              )}

              {activeTab === 'settings' && (
                <SettingsView
                  settings={settings}
                  realTodayKey={todayKey}
                  tasks={tasks}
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
                />
              )}
            </>
          )}
        </main>

        {toast && (
          <div className="toast-banner" role="status">
            <span>{toast.message}</span>
            {toast.undoSnapshot && (
              <button
                type="button"
                className="text-action-btn"
                onClick={() => {
                  setTasks(toast.undoSnapshot!);
                  setToast(null);
                }}
              >
                Undo
              </button>
            )}
          </div>
        )}

        {activeTab !== 'settings' && (
          <div className="floating-bottom-dock">
            <nav className="bottom-nav-pill" aria-label="Primary Navigation">
              <button
                type="button"
                className={`nav-item ${!searchOpen && activeTab === 'today' ? 'active' : ''}`}
                onClick={() => navigateToTab('today')}
              >
                <CheckSquare size={17} />
                <span>Tasks</span>
              </button>
              <button
                type="button"
                className={`nav-item ${!searchOpen && activeTab === 'schedule' ? 'active' : ''}`}
                onClick={() => navigateToTab('schedule')}
              >
                <CalendarDays size={17} />
                <span>Schedule</span>
              </button>
            </nav>

            <button
              type="button"
              className="fab-btn"
              aria-label="New task"
              onClick={() => openCreateModal()}
            >
              <Plus size={25} />
            </button>
          </div>
        )}

        {modalOpen && (
          <TaskModal
            todayKey={todayKey}
            initialTask={editingTask}
            defaultDate={defaultModalDate}
            onClose={closeModal}
            onSave={handleSaveTask}
            onDelete={handleDeleteTask}
            onSkip={handleSkipTask}
          />
        )}
      </div>
    </div>
  );
}

export default App;
