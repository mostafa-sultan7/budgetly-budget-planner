import type { SQLiteDatabase } from 'expo-sqlite';

import { runMigrations } from './migrate';

const migrations = [
  async (db: SQLiteDatabase) => {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS budgets (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        month INTEGER NOT NULL CHECK (month BETWEEN 1 AND 12),
        year INTEGER NOT NULL,
        income INTEGER NOT NULL DEFAULT 0 CHECK (income >= 0),
        total_amount INTEGER NOT NULL CHECK (total_amount >= 0),
        allocation_mode TEXT NOT NULL DEFAULT 'fixed' CHECK (allocation_mode IN ('fixed','percent')),
        created_at TEXT NOT NULL
      );
      CREATE UNIQUE INDEX IF NOT EXISTS idx_budget_month ON budgets(year, month);
      CREATE TABLE IF NOT EXISTS budget_categories (
        id TEXT PRIMARY KEY NOT NULL,
        budget_id TEXT NOT NULL REFERENCES budgets(id) ON DELETE CASCADE,
        category_name TEXT NOT NULL,
        color TEXT NOT NULL,
        allocated_amount INTEGER NOT NULL CHECK (allocated_amount >= 0),
        percent_bp INTEGER,
        sort_order INTEGER NOT NULL DEFAULT 0
      );
      CREATE INDEX IF NOT EXISTS idx_bc_budget ON budget_categories(budget_id);
      CREATE TABLE IF NOT EXISTS expenses (
        id TEXT PRIMARY KEY NOT NULL,
        budget_category_id TEXT NOT NULL REFERENCES budget_categories(id) ON DELETE CASCADE,
        amount INTEGER NOT NULL CHECK (amount > 0),
        note TEXT NOT NULL DEFAULT '',
        date TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_exp_cat ON expenses(budget_category_id);
    `);
  },
];

export async function initDatabase(db: SQLiteDatabase): Promise<void> {
  await runMigrations(db, migrations);
}
