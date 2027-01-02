import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Ionicons } from '@expo/vector-icons';
import { ThemePalette } from '../theme/colors';
import { AppSettings, DateKey, Task } from '../types/todo';
import {
  NotificationPermissionState,
  getNotificationPermissionStatus,
  requestNotificationPermission,
  sendTestNotification,
} from '../utils/notifications';
import { normalizeImportedTasks } from '../utils/storage';

interface SettingsViewProps {
  settings: AppSettings;
  realTodayKey: DateKey;
  tasks: Task[];
  colors: ThemePalette;
  scheduledReminderCount: number;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onResetSamples: () => void;
  onClearAll: () => void;
  onImportTasks: (tasks: Task[]) => void;
  onNotifyToast: (message: string) => void;
}

export function SettingsView({
  settings,
  realTodayKey,
  tasks,
  colors,
  scheduledReminderCount,
  onUpdateSettings,
  onResetSamples,
  onClearAll,
  onImportTasks,
  onNotifyToast,
}: SettingsViewProps) {
  const [permission, setPermission] =
    useState<NotificationPermissionState>('prompt');
  const [pasteModalOpen, setPasteModalOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');

  useEffect(() => {
    void getNotificationPermissionStatus().then(setPermission);
  }, []);

  const handleToggleNotifications = async () => {
    const nextEnabled = !settings.notificationsEnabled;
    if (nextEnabled) {
      const status = await requestNotificationPermission();
      setPermission(status);
      if (status === 'denied') {
        onNotifyToast('Notifications are blocked in device settings');
      }
    }
    onUpdateSettings({ notificationsEnabled: nextEnabled });
  };

  const handleRequestPermission = async () => {
    const status = await requestNotificationPermission();
    setPermission(status);
    if (status === 'granted') {
      onNotifyToast('Notifications allowed');
    } else if (status === 'denied') {
      onNotifyToast('Enable notifications in device settings');
    }
  };

  const handleTestReminder = async () => {
    const ok = await sendTestNotification();
    const status = await getNotificationPermissionStatus();
    setPermission(status);
    if (ok) {
      onNotifyToast('Test reminder fires in 2 seconds');
    } else {
      onNotifyToast('Notification permission not granted');
    }
  };

  const handleExport = async () => {
    try {
      const filename = `to-do-backup-${realTodayKey}.json`;
      const file = new File(Paths.cache, filename);
      file.create({ overwrite: true });
      file.write(JSON.stringify(tasks, null, 2));

      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(file.uri, {
          mimeType: 'application/json',
          dialogTitle: 'Export PulseTodo Backup',
        });
      } else {
        onNotifyToast(`Saved backup to ${filename}`);
      }
    } catch {
      onNotifyToast('Could not export backup');
    }
  };

  const handleImportFile = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/json', 'text/plain', '*/*'],
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets?.[0]) return;

      const pickedFile = new File(result.assets[0].uri);
      const text = await pickedFile.text();
      const parsed = JSON.parse(text);
      const normalized = normalizeImportedTasks(parsed);
      if (!normalized) {
        onNotifyToast('Invalid backup JSON file');
        return;
      }
      onImportTasks(normalized);
    } catch {
      onNotifyToast('Could not read backup file');
    }
  };

  const handleImportPasted = () => {
    try {
      const parsed = JSON.parse(pasteText.trim());
      const normalized = normalizeImportedTasks(parsed);
      if (!normalized) {
        onNotifyToast('Invalid tasks JSON');
        return;
      }
      onImportTasks(normalized);
      setPasteText('');
      setPasteModalOpen(false);
    } catch {
      onNotifyToast('Could not parse JSON text');
    }
  };

  const permissionLabel =
    permission === 'granted'
      ? 'Permission allowed'
      : permission === 'denied'
        ? 'Blocked in device settings'
        : permission === 'unsupported'
          ? 'Unsupported on this device'
          : 'Permission not requested yet';

  return (
    <View style={styles.container}>
      {/* Notifications */}
      <View style={styles.sectionBlock}>
        <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
          Reminders & Notifications
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.bgSurface, borderColor: colors.border },
          ]}
        >
          <View style={styles.row}>
            <View style={styles.rowInfo}>
              <Text style={[styles.rowTitle, { color: colors.textPrimary }]}>
                Task & habit reminders
              </Text>
              <Text style={[styles.rowSub, { color: colors.textSecondary }]}>
                {settings.notificationsEnabled
                  ? `${scheduledReminderCount} upcoming ${
                      scheduledReminderCount === 1 ? 'reminder' : 'reminders'
                    } · ${permissionLabel}`
                  : 'Reminders paused'}
              </Text>
            </View>

            <Pressable
              onPress={() => void handleToggleNotifications()}
              style={[
                styles.pillBtn,
                {
                  backgroundColor: settings.notificationsEnabled
                    ? colors.accentStrong
                    : colors.bgSurface2,
                  borderColor: settings.notificationsEnabled
                    ? colors.accentStrong
                    : colors.border,
                },
              ]}
            >
              <Ionicons
                name={
                  settings.notificationsEnabled
                    ? 'notifications-outline'
                    : 'notifications-off-outline'
                }
                size={14}
                color={settings.notificationsEnabled ? '#ffffff' : colors.textSecondary}
              />
              <Text
                style={[
                  styles.pillText,
                  {
                    color: settings.notificationsEnabled
                      ? '#ffffff'
                      : colors.textSecondary,
                  },
                ]}
              >
                {settings.notificationsEnabled ? 'On' : 'Off'}
              </Text>
            </Pressable>
          </View>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          <View style={styles.wrapRow}>
            {permission === 'prompt' && (
              <Pressable
                onPress={() => void handleRequestPermission()}
                style={[
                  styles.pillBtn,
                  {
                    backgroundColor: colors.accentStrong,
                    borderColor: colors.accentStrong,
                  },
                ]}
              >
                <Ionicons name="notifications-outline" size={14} color="#ffffff" />
                <Text style={[styles.pillText, { color: '#ffffff' }]}>
                  Allow notifications
                </Text>
              </Pressable>
            )}
            <Pressable
              onPress={() => void handleTestReminder()}
              style={[
                styles.pillBtn,
                { backgroundColor: colors.bgSurface2, borderColor: colors.border },
              ]}
            >
              <Ionicons name="alarm-outline" size={14} color={colors.textPrimary} />
              <Text style={[styles.pillText, { color: colors.textPrimary }]}>
                Send test reminder
              </Text>
            </Pressable>
          </View>
        </View>
      </View>

      {/* Appearance & Feel */}
      <View style={styles.sectionBlock}>
        <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
          Appearance & Feel
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.bgSurface, borderColor: colors.border },
          ]}
        >
          <View style={styles.row}>
            <View style={styles.rowInfo}>
              <Text style={[styles.rowTitle, { color: colors.textPrimary }]}>
                Color theme
              </Text>
              <Text style={[styles.rowSub, { color: colors.textSecondary }]}>
                Warm light linen or dark charcoal
              </Text>
            </View>
            <Pressable
              onPress={() =>
                onUpdateSettings({
                  theme: settings.theme === 'dark' ? 'light' : 'dark',
                })
              }
              style={[
                styles.pillBtn,
                { backgroundColor: colors.bgSurface2, borderColor: colors.border },
              ]}
            >
              <Ionicons
                name={settings.theme === 'dark' ? 'moon-outline' : 'sunny-outline'}
                size={14}
                color={colors.textPrimary}
              />
              <Text style={[styles.pillText, { color: colors.textPrimary }]}>
                {settings.theme === 'dark' ? 'Warm Dark' : 'Warm Light'}
              </Text>
            </Pressable>
          </View>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          <View style={styles.row}>
            <View style={styles.rowInfo}>
              <Text style={[styles.rowTitle, { color: colors.textPrimary }]}>
                Haptic feedback
              </Text>
              <Text style={[styles.rowSub, { color: colors.textSecondary }]}>
                Subtle vibration on check-off and reorder
              </Text>
            </View>
            <Pressable
              onPress={() =>
                onUpdateSettings({ hapticsEnabled: !settings.hapticsEnabled })
              }
              style={[
                styles.pillBtn,
                {
                  backgroundColor: settings.hapticsEnabled
                    ? colors.accentStrong
                    : colors.bgSurface2,
                  borderColor: settings.hapticsEnabled
                    ? colors.accentStrong
                    : colors.border,
                },
              ]}
            >
              <Ionicons
                name="phone-portrait-outline"
                size={14}
                color={settings.hapticsEnabled ? '#ffffff' : colors.textSecondary}
              />
              <Text
                style={[
                  styles.pillText,
                  {
                    color: settings.hapticsEnabled ? '#ffffff' : colors.textSecondary,
                  },
                ]}
              >
                {settings.hapticsEnabled ? 'On' : 'Off'}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>

      {/* Backup & Reset */}
      <View style={styles.sectionBlock}>
        <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
          Backup & Reset
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.bgSurface, borderColor: colors.border },
          ]}
        >
          <View style={styles.wrapRow}>
            <Pressable
              onPress={() => void handleExport()}
              style={[
                styles.pillBtn,
                { backgroundColor: colors.bgSurface2, borderColor: colors.border },
              ]}
            >
              <Ionicons name="share-outline" size={14} color={colors.textPrimary} />
              <Text style={[styles.pillText, { color: colors.textPrimary }]}>
                Export / Share
              </Text>
            </Pressable>

            <Pressable
              onPress={() => void handleImportFile()}
              style={[
                styles.pillBtn,
                { backgroundColor: colors.bgSurface2, borderColor: colors.border },
              ]}
            >
              <Ionicons name="document-outline" size={14} color={colors.textPrimary} />
              <Text style={[styles.pillText, { color: colors.textPrimary }]}>
                Import file
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setPasteModalOpen(true)}
              style={[
                styles.pillBtn,
                { backgroundColor: colors.bgSurface2, borderColor: colors.border },
              ]}
            >
              <Ionicons name="clipboard-outline" size={14} color={colors.textPrimary} />
              <Text style={[styles.pillText, { color: colors.textPrimary }]}>
                Paste JSON
              </Text>
            </Pressable>

            <Pressable
              onPress={onResetSamples}
              style={[
                styles.pillBtn,
                { backgroundColor: colors.bgSurface2, borderColor: colors.border },
              ]}
            >
              <Ionicons name="refresh-outline" size={14} color={colors.textPrimary} />
              <Text style={[styles.pillText, { color: colors.textPrimary }]}>
                Sample tasks
              </Text>
            </Pressable>

            <Pressable
              onPress={onClearAll}
              style={[
                styles.pillBtn,
                { backgroundColor: colors.dangerSoft, borderColor: colors.danger },
              ]}
            >
              <Ionicons name="trash-outline" size={14} color={colors.danger} />
              <Text style={[styles.pillText, { color: colors.danger }]}>Clear all</Text>
            </Pressable>
          </View>
        </View>
      </View>

      {/* Paste JSON Modal */}
      <Modal
        visible={pasteModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setPasteModalOpen(false)}
      >
        <View style={[styles.modalBackdrop, { backgroundColor: colors.backdrop }]}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: colors.bgApp, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.rowTitle, { color: colors.textPrimary, fontSize: 16 }]}>
              Paste Backup JSON
            </Text>
            <Text style={[styles.rowSub, { color: colors.textSecondary }]}>
              Paste your exported PulseTodo tasks JSON array below.
            </Text>
            <TextInput
              style={[
                styles.jsonInput,
                {
                  backgroundColor: colors.bgSurface2,
                  color: colors.textPrimary,
                  borderColor: colors.border,
                },
              ]}
              multiline
              placeholder='[{"id": "...", "title": "..."}]'
              placeholderTextColor={colors.textMuted}
              value={pasteText}
              onChangeText={setPasteText}
            />
            <View style={styles.modalFooter}>
              <Pressable
                onPress={() => setPasteModalOpen(false)}
                style={[
                  styles.pillBtn,
                  { backgroundColor: colors.bgSurface2, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.pillText, { color: colors.textPrimary }]}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={handleImportPasted}
                style={[
                  styles.pillBtn,
                  {
                    backgroundColor: colors.accentStrong,
                    borderColor: colors.accentStrong,
                  },
                ]}
              >
                <Text style={[styles.pillText, { color: '#ffffff' }]}>Import tasks</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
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
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    paddingHorizontal: 4,
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    gap: 14,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  rowInfo: {
    flex: 1,
    minWidth: 0,
  },
  rowTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  rowSub: {
    fontSize: 12.5,
    marginTop: 2,
    lineHeight: 17,
  },
  divider: {
    height: 1,
    width: '100%',
  },
  wrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  pillText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 18,
    gap: 12,
  },
  jsonInput: {
    minHeight: 140,
    maxHeight: 240,
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    fontSize: 12.5,
    textAlignVertical: 'top',
  },
  modalFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
});
