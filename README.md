# PulseTodo — Mobile To-Do & Daily Habits App (Expo React Native)

A calm, offline-first mobile To-Do & Daily Habits app built with **Expo React Native** supporting:
- **Tasks (`Today`)**: Focused daily view with overdue recovery, priority groups, and instant reordering.
- **Daily Habits (`Daily`)**: Dedicated page for everyday routines (like reading or vitamins) with live streaks, 7-day completion dot strips, and zero overdue clutter.
- **Schedule (`Schedule`)**: 7-day week strip, native date picker, and 14-day recurring task forecast (fixed calendar & after-completion intervals).
- **Timed Local Notifications**: Per-task and per-habit reminders with configurable lead times (`At time`, `10m`, `30m`, `1h before`) powered offline by `expo-notifications`.
- **Automatic Capacitor Migration**: When installed as an in-place Android update over `com.pulsetodo.app` (signed with the same keystore), automatically migrates existing tasks from the old Capacitor WebView `localStorage` into `AsyncStorage`.

## Run in Expo Go

```bash
npm install
npx expo start
```

Scan the QR code with **Expo Go** on your phone.

## Run Unit Tests & Typecheck

```bash
npm test
npm run typecheck
```
