import { Download, Moon, RotateCcw, Sun, Trash2, Upload } from 'lucide-react';
import { AppSettings, DateKey, Task } from '../types/todo';

interface SettingsViewProps {
  settings: AppSettings;
  realTodayKey: DateKey;
  tasks: Task[];
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onResetSamples: () => void;
  onClearAll: () => void;
  onImportTasks: (tasks: Task[]) => void;
}

export function SettingsView({
  settings,
  realTodayKey,
  tasks,
  onUpdateSettings,
  onResetSamples,
  onClearAll,
  onImportTasks,
}: SettingsViewProps) {
  const handleExport = () => {
    const blob = new Blob([JSON.stringify(tasks, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `to-do-backup-${realTodayKey}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (Array.isArray(parsed)) {
          onImportTasks(parsed);
        }
      } catch {
        // Ignore invalid JSON
      }
    };
    reader.readAsText(file);
  };

  return (
    <>
      <div className="section-block">
        <span className="section-title">Appearance</span>
        <div className="settings-card">
          <div className="settings-row">
            <div className="settings-row-info">
              <strong>Color theme</strong>
              <span>Warm light linen or dark charcoal</span>
            </div>
            <button
              type="button"
              className="pill-btn"
              onClick={() =>
                onUpdateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
              }
            >
              {settings.theme === 'dark' ? <Moon size={14} /> : <Sun size={14} />}
              {settings.theme === 'dark' ? 'Warm Dark' : 'Warm Light'}
            </button>
          </div>
        </div>
      </div>

      <div className="section-block">
        <span className="section-title">Backup & Reset</span>
        <div className="settings-card">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button type="button" className="pill-btn" onClick={handleExport}>
              <Download size={14} /> Export backup
            </button>
            <label className="pill-btn" style={{ cursor: 'pointer' }}>
              <Upload size={14} /> Import backup
              <input
                type="file"
                accept="application/json"
                style={{ display: 'none' }}
                onChange={handleImport}
              />
            </label>
            <button type="button" className="pill-btn" onClick={onResetSamples}>
              <RotateCcw size={14} /> Sample tasks
            </button>
            <button
              type="button"
              className="pill-btn"
              style={{ color: 'var(--danger)' }}
              onClick={onClearAll}
            >
              <Trash2 size={14} /> Clear all
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
