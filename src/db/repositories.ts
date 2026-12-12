import type { SQLiteDatabase } from 'expo-sqlite';

import { createId, nowISO } from '@/lib/id';
import type { AllocationMode, Budget, BudgetCategory, BudgetWithTotals, Expense } from '@/types/models';

interface BudgetRow {
  id: string;
  name: string;
  month: number;
  year: number;
  income: number;
  total_amount: number;
  allocation_mode: AllocationMode;
  created_at: string;
  allocated?: number | null;
  spent?: number | null;
  category_count?: number | null;
}

interface CategoryRow {
  id: string;
  budget_id: string;
  category_name: string;
  color: string;
  allocated_amount: number;
  percent_bp: number | null;
  sort_order: number;
  spent: number | null;
}

interface ExpenseRow {
  id: string;
  budget_category_id: string;
  amount: number;
  note: string;
  date: string;
  created_at: string;
}

const toBudget = (r: BudgetRow): BudgetWithTotals => ({
  id: r.id,
  name: r.name,
  month: r.month,
  year: r.year,
  income: r.income,
  totalAmount: r.total_amount,
  allocationMode: r.allocation_mode,
  createdAt: r.created_at,
  allocated: r.allocated ?? 0,
  spent: r.spent ?? 0,
  categoryCount: r.category_count ?? 0,
});

const toCategory = (r: CategoryRow): BudgetCategory => ({
  id: r.id,
  budgetId: r.budget_id,
  categoryName: r.category_name,
  color: r.color,
  allocatedAmount: r.allocated_amount,
  percentBp: r.percent_bp,
  spentAmount: r.spent ?? 0,
  sortOrder: r.sort_order,
});

const toExpense = (r: ExpenseRow): Expense => ({
  id: r.id,
  budgetCategoryId: r.budget_category_id,
  amount: r.amount,
  note: r.note,
  date: r.date,
  createdAt: r.created_at,
});

const BUDGET_SELECT = `
  SELECT b.*,
    (SELECT SUM(allocated_amount) FROM budget_categories WHERE budget_id = b.id) AS allocated,
    (SELECT SUM(e.amount) FROM expenses e JOIN budget_categories c ON c.id = e.budget_category_id WHERE c.budget_id = b.id) AS spent,
    (SELECT COUNT(*) FROM budget_categories WHERE budget_id = b.id) AS category_count
  FROM budgets b`;

export async function listBudgets(db: SQLiteDatabase): Promise<BudgetWithTotals[]> {
  const rows = await db.getAllAsync<BudgetRow>(`${BUDGET_SELECT} ORDER BY b.year DESC, b.month DESC`);
  return rows.map(toBudget);
}

export async function getBudget(db: SQLiteDatabase, id: string): Promise<BudgetWithTotals | null> {
  const r = await db.getFirstAsync<BudgetRow>(`${BUDGET_SELECT} WHERE b.id = ?`, id);
  return r ? toBudget(r) : null;
}

export async function getBudgetForMonth(db: SQLiteDatabase, year: number, month: number): Promise<BudgetWithTotals | null> {
  const r = await db.getFirstAsync<BudgetRow>(`${BUDGET_SELECT} WHERE b.year = ? AND b.month = ?`, year, month);
  return r ? toBudget(r) : null;
}

export async function listCategories(db: SQLiteDatabase, budgetId: string): Promise<BudgetCategory[]> {
  const rows = await db.getAllAsync<CategoryRow>(
    `SELECT c.*, (SELECT SUM(amount) FROM expenses WHERE budget_category_id = c.id) AS spent
     FROM budget_categories c WHERE c.budget_id = ? ORDER BY c.sort_order, c.category_name`,
    budgetId,
  );
  return rows.map(toCategory);
}

export async function getCategory(db: SQLiteDatabase, id: string): Promise<BudgetCategory | null> {
  const r = await db.getFirstAsync<CategoryRow>(
    `SELECT c.*, (SELECT SUM(amount) FROM expenses WHERE budget_category_id = c.id) AS spent FROM budget_categories c WHERE c.id = ?`,
    id,
  );
  return r ? toCategory(r) : null;
}

export interface BudgetInput {
  id?: string;
  name: string;
  month: number;
  year: number;
  income: number;
  totalAmount: number;
  allocationMode: AllocationMode;
}

export interface CategoryInput {
  id?: string;
  categoryName: string;
  color: string;
  allocatedAmount: number;
  percentBp: number | null;
}

export async function saveBudget(db: SQLiteDatabase, input: BudgetInput): Promise<string> {
  const clash = await db.getFirstAsync<{ id: string }>('SELECT id FROM budgets WHERE year = ? AND month = ? AND id != ?', input.year, input.month, input.id ?? '');
  if (clash) throw new Error('A budget for this month already exists.');
  if (input.id) {
    await db.runAsync(
      'UPDATE budgets SET name = ?, month = ?, year = ?, income = ?, total_amount = ?, allocation_mode = ? WHERE id = ?',
      input.name.trim(), input.month, input.year, input.income, input.totalAmount, input.allocationMode, input.id,
    );
    return input.id;
  }
  const id = createId();
  await db.runAsync(
    'INSERT INTO budgets (id, name, month, year, income, total_amount, allocation_mode, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    id, input.name.trim(), input.month, input.year, input.income, input.totalAmount, input.allocationMode, nowISO(),
  );
  return id;
}

/** Replaces the allocation set of a budget. Categories that are removed lose their expenses (after user confirmation). */
export async function saveAllocations(db: SQLiteDatabase, budgetId: string, mode: AllocationMode, lines: readonly CategoryInput[]): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync('UPDATE budgets SET allocation_mode = ? WHERE id = ?', mode, budgetId);
    const existing = await db.getAllAsync<{ id: string }>('SELECT id FROM budget_categories WHERE budget_id = ?', budgetId);
    const keep = new Set(lines.filter((l) => l.id).map((l) => l.id));
    for (const e of existing) {
      if (!keep.has(e.id)) await db.runAsync('DELETE FROM budget_categories WHERE id = ?', e.id);
    }
    for (const [i, l] of lines.entries()) {
      if (l.id) {
        await db.runAsync(
          'UPDATE budget_categories SET category_name = ?, color = ?, allocated_amount = ?, percent_bp = ?, sort_order = ? WHERE id = ?',
          l.categoryName.trim(), l.color, l.allocatedAmount, l.percentBp, i, l.id,
        );
      } else {
        await db.runAsync(
          'INSERT INTO budget_categories (id, budget_id, category_name, color, allocated_amount, percent_bp, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)',
          createId(), budgetId, l.categoryName.trim(), l.color, l.allocatedAmount, l.percentBp, i,
        );
      }
    }
  });
}

export async function createBudgetWithAllocations(db: SQLiteDatabase, budget: BudgetInput, lines: readonly CategoryInput[]): Promise<string> {
  let id = '';
  await db.withTransactionAsync(async () => {
    id = await saveBudget(db, budget);
    for (const [i, l] of lines.entries()) {
      await db.runAsync(
        'INSERT INTO budget_categories (id, budget_id, category_name, color, allocated_amount, percent_bp, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)',
        createId(), id, l.categoryName.trim(), l.color, l.allocatedAmount, l.percentBp, i,
      );
    }
  });
  return id;
}

export async function deleteBudget(db: SQLiteDatabase, id: string): Promise<void> {
  await db.runAsync('DELETE FROM budgets WHERE id = ?', id);
}

/* ---------------------------------------------------------------- Expenses */

export async function listExpenses(db: SQLiteDatabase, categoryId: string): Promise<Expense[]> {
  const rows = await db.getAllAsync<ExpenseRow>('SELECT * FROM expenses WHERE budget_category_id = ? ORDER BY date DESC, created_at DESC', categoryId);
  return rows.map(toExpense);
}

export async function listBudgetExpenses(db: SQLiteDatabase, budgetId: string, limit = 10): Promise<(Expense & { categoryName: string; color: string })[]> {
  const rows = await db.getAllAsync<ExpenseRow & { category_name: string; color: string }>(
    `SELECT e.*, c.category_name, c.color FROM expenses e JOIN budget_categories c ON c.id = e.budget_category_id
     WHERE c.budget_id = ? ORDER BY e.date DESC, e.created_at DESC LIMIT ?`,
    budgetId, limit,
  );
  return rows.map((r) => ({ ...toExpense(r), categoryName: r.category_name, color: r.color }));
}

export async function getExpense(db: SQLiteDatabase, id: string): Promise<Expense | null> {
  const r = await db.getFirstAsync<ExpenseRow>('SELECT * FROM expenses WHERE id = ?', id);
  return r ? toExpense(r) : null;
}

export async function saveExpense(db: SQLiteDatabase, input: Omit<Expense, 'id' | 'createdAt'> & { id?: string }): Promise<void> {
  if (input.id) {
    await db.runAsync('UPDATE expenses SET budget_category_id = ?, amount = ?, note = ?, date = ? WHERE id = ?', input.budgetCategoryId, input.amount, input.note.trim(), input.date, input.id);
  } else {
    await db.runAsync(
      'INSERT INTO expenses (id, budget_category_id, amount, note, date, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      createId(), input.budgetCategoryId, input.amount, input.note.trim(), input.date, nowISO(),
    );
  }
}

export async function deleteExpense(db: SQLiteDatabase, id: string): Promise<void> {
  await db.runAsync('DELETE FROM expenses WHERE id = ?', id);
}

export async function deleteAllData(db: SQLiteDatabase): Promise<void> {
  await db.runAsync('DELETE FROM budgets');
}

export async function rescaleAmounts(db: SQLiteDatabase, shift: number): Promise<void> {
  if (shift === 0) return;
  const f = 10 ** Math.abs(shift);
  const up = (col: string) => (shift > 0 ? `${col} * ${f}` : `CAST(ROUND(${col} * 1.0 / ${f}) AS INTEGER)`);
  await db.withTransactionAsync(async () => {
    await db.runAsync(`UPDATE budgets SET income = ${up('income')}, total_amount = ${up('total_amount')}`);
    await db.runAsync(`UPDATE budget_categories SET allocated_amount = ${up('allocated_amount')}`);
    await db.runAsync(`UPDATE expenses SET amount = MAX(1, ${up('amount')})`);
  });
}
