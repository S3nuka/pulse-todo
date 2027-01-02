import { useEffect, useRef } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import { AppSettings, Task } from '../types/todo';
import {
  LEGACY_SETTINGS_STORAGE_KEY,
  LEGACY_TASKS_STORAGE_KEY,
  markCapacitorMigrationDone,
  normalizeImportedTasks,
} from '../utils/storage';

interface CapacitorMigratorProps {
  active: boolean;
  onFinished: (payload: {
    migratedTasks?: Task[];
    migratedSettings?: Partial<AppSettings>;
  }) => void;
}

const MIGRATION_HTML = `<!DOCTYPE html>
<html>
  <head><meta charset="utf-8" /></head>
  <body>
    <script>
      (function () {
        try {
          var tasksRaw = window.localStorage.getItem('${LEGACY_TASKS_STORAGE_KEY}');
          var settingsRaw = window.localStorage.getItem('${LEGACY_SETTINGS_STORAGE_KEY}');
          window.ReactNativeWebView.postMessage(JSON.stringify({
            ok: true,
            tasksRaw: tasksRaw,
            settingsRaw: settingsRaw
          }));
        } catch (err) {
          window.ReactNativeWebView.postMessage(JSON.stringify({
            ok: false,
            error: String(err)
          }));
        }
      })();
    </script>
  </body>
</html>`;

/**
 * Hidden one-time Android WebView bridge that reads legacy Capacitor localStorage
 * at origin https://localhost when upgrading com.pulsetodo.app in place.
 */
export function CapacitorMigrator({ active, onFinished }: CapacitorMigratorProps) {
  const handledRef = useRef(false);

  const finishOnce = async (payload: {
    migratedTasks?: Task[];
    migratedSettings?: Partial<AppSettings>;
  }): Promise<void> => {
    if (handledRef.current) return;
    handledRef.current = true;
    await markCapacitorMigrationDone();
    onFinished(payload);
  };

  useEffect(() => {
    if (!active) return;

    if (Platform.OS !== 'android') {
      void finishOnce({});
      return;
    }

    const timeout = setTimeout(() => {
      void finishOnce({});
    }, 3000);

    return () => clearTimeout(timeout);
  }, [active]);

  if (!active || Platform.OS !== 'android') {
    return null;
  }

  const handleMessage = (event: WebViewMessageEvent) => {
    try {
      const msg = JSON.parse(event.nativeEvent.data) as {
        ok?: boolean;
        tasksRaw?: string | null;
        settingsRaw?: string | null;
      };

      let migratedTasks: Task[] | undefined;
      let migratedSettings: Partial<AppSettings> | undefined;

      if (msg.tasksRaw) {
        const parsedTasks = JSON.parse(msg.tasksRaw);
        const normalized = normalizeImportedTasks(parsedTasks);
        if (normalized && normalized.length > 0) {
          migratedTasks = normalized;
        }
      }

      if (msg.settingsRaw) {
        const parsedSettings = JSON.parse(msg.settingsRaw);
        if (parsedSettings && typeof parsedSettings === 'object') {
          migratedSettings = parsedSettings as Partial<AppSettings>;
        }
      }

      void finishOnce({ migratedTasks, migratedSettings });
    } catch {
      void finishOnce({});
    }
  };

  return (
    <View style={styles.hidden} pointerEvents="none">
      <WebView
        source={{ html: MIGRATION_HTML, baseUrl: 'https://localhost' }}
        originWhitelist={['*']}
        javaScriptEnabled
        domStorageEnabled
        onMessage={handleMessage}
        onError={() => {
          void finishOnce({});
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  hidden: {
    position: 'absolute',
    width: 1,
    height: 1,
    opacity: 0,
    left: -9999,
    top: -9999,
  },
});
