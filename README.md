# Budgetly

Budgetly is a monthly budget planner. You set your income and a spending limit, split it across categories (by amount or by percentage), then log what you actually spend. The point is to see planned vs actual side by side and catch the categories that are about to go over.

<p align="center">
  <img src="docs/screenshots/1-dashboard.png" width="200" alt="Dashboard" />
  <img src="docs/screenshots/2-budgets.png" width="200" alt="Budgets" />
  <img src="docs/screenshots/3-overview.png" width="200" alt="Overview" />
</p>

## Features

- Monthly dashboard with limit, spent, remaining and a usage ring
- Allocate categories by fixed amount or by percentage
- Copy last month's budget in one tap
- "Needs attention" list for categories at 80% or more of their limit
- Planned vs actual per category, with over-allocation and overspending warnings
- Overview screen with a monthly chart of spending vs limit

It works fully offline. No account, no ads, no analytics, and nothing gets uploaded anywhere.

## Running it

You need Node 20+.

```bash
npm install
npx expo start
```

Then press `a` to open it on an Android emulator, or scan the QR code with Expo Go.

To run the tests:

```bash
npm test
npm run typecheck
```

For a release build: `npx expo prebuild` and then `npx expo run:android --variant release`, or use EAS Build.

## Built with

Expo + React Native, TypeScript, Expo Router, SQLite (expo-sqlite).

```
src/
  app/         screens (Expo Router)
  components/  UI components
  db/          SQLite schema and queries
  features/    business logic + tests
  lib/         helpers (money, dates, ...)
  data/        static JSON content
```

## A few notes

- Amounts are integers in minor units. Percentages are stored as basis points (1% = 100).
- When percentages add up to 100% the amounts are split with the largest remainder method, so they always add up exactly to the limit.
- "Spent" is never stored, it's always `SUM(expenses.amount)`, so it can't get out of sync.

## Privacy

Privacy policy: https://mostafa-sultan7.github.io/apps-privacy/com.mostafasultan.budgetly/
