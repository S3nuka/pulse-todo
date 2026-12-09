# PulseTodo — Mobile To-Do App (Browser-First + Capacitor)

A mobile-first To-Do List app supporting one-time tasks, scheduled dates/times, and flexible recurring intervals (such as every day, every 2 days, or every N weeks) with both **fixed calendar** and **after-completion** scheduling.

## Test Everything in Your Browser

```bash
npm install
npm run dev
```

Open the local URL shown in the terminal (by default `http://localhost:5173`):

- **Phone Frame & Full-Width Toggle**: On desktop browsers, preview the app inside a mobile phone frame or switch to full-width mode.
- **Browser Test Clock (`-1d`, `Real Today`, `+1d`, `+2d`, `+7d`)**: Simulate future or past days right inside the browser (in the top bar on desktop, or in the **Settings** tab on mobile) to test recurring intervals like "every 2 days", overdue handling, and series duration limits immediately.
- **14-Day Forecast**: Open the **Schedule** tab to inspect upcoming one-time tasks and projected future occurrences of recurring tasks.

## Run Unit Tests

```bash
npm test
```

## Build for Production or Mobile (Capacitor)

```bash
npm run build
```

When you are ready to package it as a native Android or iOS app:

```bash
npm install @capacitor/android   # or @capacitor/ios
npx cap add android            # or ios
npm run cap:sync
npx cap open android
```
