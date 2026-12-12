<div align="center">

<img src="docs/icon.png" alt="Budgetly icon" width="120" height="120" />

# 📊 Budgetly

**Plan a monthly budget by category, log spending and stay within your limits.**

![Expo](https://img.shields.io/badge/Expo_SDK-58-000020?logo=expo&logoColor=white) ![React Native](https://img.shields.io/badge/React_Native-0.88.1-61DAFB?logo=react&logoColor=black) ![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white) ![SQLite](https://img.shields.io/badge/SQLite-on--device-003B57?logo=sqlite&logoColor=white) ![Offline](https://img.shields.io/badge/100%25-offline-2ea44f) ![Platform](https://img.shields.io/badge/platform-Android%20%7C%20iOS-lightgrey)

</div>

---

Budgetly helps you give every part of your income a job. Split your monthly money across spending categories, record what you actually spend and see at a glance which categories are on track and which need attention. It works without an account and without an internet connection.

<table>
  <tr>
    <td align="center" width="33%"><img src="docs/screenshots/1-dashboard.png" alt="Dashboard" width="220"/><br/><sub><b>Dashboard</b></sub></td>
    <td align="center" width="33%"><img src="docs/screenshots/2-budgets.png" alt="Budgets" width="220"/><br/><sub><b>Budgets</b></sub></td>
    <td align="center" width="33%"><img src="docs/screenshots/3-overview.png" alt="Overview" width="220"/><br/><sub><b>Overview</b></sub></td>
  </tr>
</table>

## ✨ Highlights

- Budget dashboard for any month: spending limit, amount spent, amount remaining, a usage ring, income, allocated, unallocated and planned savings
- Per-category progress bars and a "Needs attention" list for categories at 80% or more of their limit
- Create a monthly budget with income, a spending limit and category allocations as fixed amounts or percentages, starting from suggested categories
- Copy last month's budget in one tap
- Add, rename, recolor or remove categories and adjust their limits at any time
- Budget details with planned vs actual for every category, recent expenses and clear over-allocation and overspending warnings
- Category details showing the allocation, its share of the limit and every expense recorded against it
- Add, edit and delete expenses, kept within the budget's month

## 🔒 Privacy first

- **No account, no sign-up.** Open the app and start.
- **No internet required.** Everything is stored and computed on the device.
- **No ads, no trackers, no analytics.**
- Privacy policy: <https://mostafa-sultan7.github.io/apps-privacy/com.mostafasultan.budgetly/>

## Features

- **Onboarding** with display-currency selection.
- **Budget dashboard** (any month via the month switcher): spending limit, actual spending, remaining amount, utilization ring, income / allocated / unallocated / planned savings, per-category progress bars and a "Needs attention" list for categories near (≥ 80%) or over their limit.
- **Create monthly budget:** month, name, income, spending limit and category allocations by **fixed amount or percentage** (switching modes converts values). Suggested categories are pre-filled from `src/data/defaultCategories.json`. Validation covers names, duplicates, invalid amounts and allocations above the limit. One budget per month.
- **Copy previous month** in one tap (from the dashboard's empty state or the create screen).
- **Budget categories:** edit category limits, add, rename, recolor or remove categories. Removing a category that has expenses asks for confirmation.
- **Budget details:** planned vs actual for every category, recent expenses, overspending and over-allocation warnings, delete budget.
- **Category details:** allocation, percent of the limit and every expense recorded against it.
- **Expenses:** add, edit and delete actual spending. Dates are restricted to the budget's month.
- **Spending overview:** months within limit, average utilization, monthly performance chart (actual vs limit) and a per-category planned vs actual comparison for any budget.
- **Settings:** display currency (no exchange rates are ever fetched), theme, sample data, delete all data.

**Allocated vs spent:** allocated money is your plan, stored on `budget_categories.allocated_amount`. Spent money is the sum of real `expenses`. The UI always labels them separately ("Spent X of Y", "Planned vs actual").

## Data model (SQLite)

| Table | Columns |
| --- | --- |
| `budgets` | id, name, month, year, income, total_amount (spending limit), allocation_mode, created_at. Unique on (year, month) |
| `budget_categories` | id, budget_id, category_name, color, allocated_amount, percent_bp (basis points when allocated by percent), sort_order |
| `expenses` | id, budget_category_id, amount, note, date, created_at |

`spentAmount` on a category is derived (`SUM(expenses.amount)`), so it can never drift out of sync. All amounts are integers in minor units. Percentages are basis points (1% = 100); when they total 100% the amounts are distributed with the largest-remainder method so they add up exactly to the limit.

## Tests

`src/features/__tests__/budget.test.ts` covers category status thresholds, budget summaries, exact percent allocation, percent parsing and formatting, allocation validation, draft resolution in both modes and month wrap-around.

## Native permissions

None. This app does not need camera, notifications, location or any other permission.

## Getting started

Requirements: Node.js 20+ and npm. For a phone, install **Expo Go** or build a development client (see below).

```bash
npm install
npm start            # starts the Expo dev server; press a (Android) or i (iOS)
```

Useful scripts:

| Command | What it does |
| --- | --- |
| `npm start` | Start the Metro dev server |
| `npm run android` / `npm run ios` | Start and open on a device or emulator |
| `npm run typecheck` | `tsc --noEmit` with strict mode |
| `npm test` | Run the Jest unit tests |

### Production builds

The project uses Continuous Native Generation (no committed `ios/` or `android/` folders).

```bash
npx eas-cli@latest build --platform android --profile production
npx eas-cli@latest build --platform ios --profile production
# or build locally (requires Android Studio / Xcode):
npx expo run:android --variant release
npx expo run:ios --configuration Release
```

Run `npx eas-cli@latest build:configure` once to create `eas.json`. The bundle identifiers in `app.json` (`com.offline.*`) are placeholders, so change them to your own before publishing.

## Offline guarantee

- No backend, no accounts, no analytics, no network requests anywhere in the code.
- All data lives on the device (SQLite and/or AsyncStorage). Static content ships as JSON in `src/data/`.
- Exports go through the operating system's share sheet; the app itself never uploads anything.
- The test for this: put the device in airplane mode and use the app normally.

## Architecture

```
src/
  app/            Expo Router screens (file-based routes). Only UI + wiring.
  components/
    ui/           Design-system kit: Text, Card, Button, fields, pickers, charts, onboarding…
    AppProviders  Safe area, theme, navigation theme, status bar
  hooks/          React hooks (data loading on focus, persisted preferences, settings)
  services/       Side-effects: notifications, sharing/export, domain services
  db/             SQLite schema, versioned migrations (PRAGMA user_version) and repositories
  features/       Pure business logic (no React, no I/O) + unit tests
  lib/            Pure utilities: money (integer minor units), dates (timezone-safe day keys), CSV, ids, validation
  types/          Domain models
  constants/      App identity, icon sets and other constants
  data/           Static JSON content
  theme/          Design tokens (colors for light/dark, spacing, radius, typography) and ThemeProvider
```

Principles:

- **Business logic is pure and tested.** Screens call repositories/services; calculations live in `src/features` and `src/lib`.
- **Money is stored as integers** in minor units (cents) and formatted only for display.
- **Dates are local calendar days** (`YYYY-MM-DD`). Day arithmetic happens in UTC on those keys, so daylight-saving changes and time zones never shift a day.
- **Light and dark mode** follow the system by default and can be overridden in Settings.
- **Accessibility:** every interactive element has a role and label; touch targets are at least 44pt; charts carry text descriptions.

## Shared dependencies

| Package | Why |
| --- | --- |
| `expo`, `react`, `react-native` | Runtime |
| `expo-router`, `react-native-screens`, `react-native-safe-area-context`, `react-native-gesture-handler` | Navigation |
| `expo-sqlite` | Structured local database |
| `@react-native-async-storage/async-storage` | Small preferences (theme, currency, onboarding flag) |
| `expo-notifications` | Local (on-device) scheduled notifications. No push service is used |
| `expo-file-system`, `expo-sharing` | Writing export files and opening the share sheet |
| `react-native-svg` | Charts and rings |
| `@expo/vector-icons` | Icons |
| `expo-haptics` | Subtle tap feedback |
| `expo-clipboard` | Copy to clipboard |
| `expo-status-bar`, `expo-constants`, `expo-linking`, `expo-font`, `expo-splash-screen` | Standard Expo app plumbing |
| `jest`, `babel-jest`, `@types/jest` (dev) | Unit tests |

Packages an app doesn't use have been removed from its `package.json`.

## Verification performed

- `npm run typecheck`: passes with `strict` and `noUncheckedIndexedAccess`
- `npm test`: all suites pass
- `npx expo export --platform android`: bundles successfully with networking disabled (`EXPO_OFFLINE=1`)
- Screens were rendered and exercised in a headless browser (light and dark) to check for runtime errors.

---

<div align="center">

**Budgetly** v1.0.0 · `com.mostafasultan.budgetly` · Built with Expo + React Native + TypeScript

Made by [Mostafa Sultan](https://github.com/mostafa-sultan7)

</div>
