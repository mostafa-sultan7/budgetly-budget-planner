import type { SQLiteDatabase } from 'expo-sqlite';

import { createBudgetWithAllocations, getBudgetForMonth, listCategories, saveExpense } from '@/db/repositories';
import defaults from '@/data/defaultCategories.json';
import { amountsFromPercents, previousMonth } from '@/features/budget';
import { addDays, formatMonth, parts, todayKey } from '@/lib/date';

const SPEND_RATIO: Record<string, number> = {
  Housing: 1,
  'Food & Groceries': 0.86,
  Transport: 0.62,
  Utilities: 0.95,
  Health: 0.3,
  Entertainment: 1.18,
  Personal: 0.55,
  Savings: 1,
  Other: 0.2,
};

/** Creates realistic budgets for last month and this month. Returns false if both already exist. */
export async function loadSampleBudget(db: SQLiteDatabase): Promise<boolean> {
  const now = parts(todayKey());
  const prev = previousMonth(now.year, now.month);
  let created = false;
  for (const [ym, progress] of [[prev, 1], [{ year: now.year, month: now.month }, Math.min(1, now.day / 30)]] as const) {
    if (await getBudgetForMonth(db, ym.year, ym.month)) continue;
    const limit = 2_400_00;
    const amounts = amountsFromPercents(limit, defaults.map((d) => d.percent * 100));
    const id = await createBudgetWithAllocations(
      db,
      { name: formatMonth(ym.year, ym.month), year: ym.year, month: ym.month, income: 3_000_00, totalAmount: limit, allocationMode: 'percent' },
      defaults.map((d, i) => ({ categoryName: d.name, color: d.color, allocatedAmount: amounts[i] ?? 0, percentBp: d.percent * 100 })),
    );
    const cats = await listCategories(db, id);
    const first = `${ym.year}-${String(ym.month).padStart(2, '0')}-01`;
    for (const c of cats) {
      const target = Math.round(c.allocatedAmount * (SPEND_RATIO[c.categoryName] ?? 0.5) * progress);
      if (target <= 0) continue;
      const pieces = c.categoryName === 'Housing' || c.categoryName === 'Savings' ? 1 : 3;
      for (let p = 0; p < pieces; p++) {
        const amount = p === pieces - 1 ? target - Math.floor(target / pieces) * (pieces - 1) : Math.floor(target / pieces);
        const day = Math.min(Math.max(0, Math.floor((p + 1) * 8 * progress) - 1), 27);
        await saveExpense(db, { budgetCategoryId: c.id, amount, note: pieces === 1 ? c.categoryName : `${c.categoryName} #${p + 1}`, date: addDays(first, day) });
      }
    }
    created = true;
  }
  return created;
}
