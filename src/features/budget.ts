import { allocateByWeights } from '@/lib/money';

export type CategoryStatus = 'ok' | 'warning' | 'over' | 'unplanned';

/** Fraction of an allocation that triggers the "approaching limit" warning. */
export const WARNING_THRESHOLD = 0.8;

export function categoryStatus(allocated: number, spent: number): CategoryStatus {
  if (allocated <= 0) return spent > 0 ? 'unplanned' : 'ok';
  if (spent > allocated) return 'over';
  if (spent >= allocated * WARNING_THRESHOLD) return 'warning';
  return 'ok';
}

export interface AllocationLine {
  allocated: number;
  spent: number;
}

export interface BudgetSummary {
  limit: number;
  allocated: number;
  unallocated: number;
  spent: number;
  remaining: number;
  /** spent / limit (0 when limit is 0) */
  utilization: number;
  overAllocated: boolean;
  overspent: boolean;
  overCount: number;
  warningCount: number;
  plannedSavings: number;
}

export function summarizeBudget(limit: number, income: number, lines: readonly AllocationLine[]): BudgetSummary {
  const allocated = lines.reduce((a, l) => a + l.allocated, 0);
  const spent = lines.reduce((a, l) => a + l.spent, 0);
  let overCount = 0;
  let warningCount = 0;
  for (const l of lines) {
    const s = categoryStatus(l.allocated, l.spent);
    if (s === 'over' || s === 'unplanned') overCount++;
    else if (s === 'warning') warningCount++;
  }
  return {
    limit,
    allocated,
    unallocated: limit - allocated,
    spent,
    remaining: limit - spent,
    utilization: limit > 0 ? spent / limit : 0,
    overAllocated: allocated > limit,
    overspent: spent > limit,
    overCount,
    warningCount,
    plannedSavings: income - limit,
  };
}

/**
 * Converts percentages (basis points, 100 = 1%) of a spending limit into exact
 * amounts. When percentages add up to 100% the amounts add up exactly to the
 * limit (largest remainder); otherwise each share is rounded down so the
 * total can never exceed the planned portion.
 */
export function amountsFromPercents(limit: number, percentsBp: readonly number[]): number[] {
  const totalBp = percentsBp.reduce((a, b) => a + b, 0);
  if (totalBp === 10_000) return allocateByWeights(limit, percentsBp);
  return percentsBp.map((bp) => Math.floor((limit * bp) / 10_000));
}

/** Basis points each amount represents of the limit (rounded). */
export function percentsFromAmounts(limit: number, amounts: readonly number[]): number[] {
  if (limit <= 0) return amounts.map(() => 0);
  return amounts.map((a) => Math.round((a * 10_000) / limit));
}

/** Parses "12.5" (percent) into basis points. */
export function parsePercent(input: string): number | null {
  const s = input.trim().replace('%', '');
  if (!/^\d{1,3}(\.\d{0,2})?$/.test(s)) return null;
  const [w = '0', f = ''] = s.split('.');
  const bp = Number(w) * 100 + Number((f + '00').slice(0, 2));
  return bp <= 10_000 ? bp : null;
}

export function formatBp(bp: number): string {
  const s = (bp / 100).toFixed(2).replace(/\.?0+$/, '');
  return `${s}%`;
}

export interface DraftLine {
  name: string;
  amount: number | null;
}

/** Validates category allocations against the spending limit. */
export function validateAllocations(limit: number, lines: readonly DraftLine[]): { lineErrors: (string | undefined)[]; formError?: string } {
  const seen = new Set<string>();
  const lineErrors = lines.map((l) => {
    const name = l.name.trim();
    if (!name) return 'Name is required.';
    if (name.length > 40) return 'Keep names under 40 characters.';
    const key = name.toLowerCase();
    if (seen.has(key)) return 'Duplicate category name.';
    seen.add(key);
    if (l.amount === null) return 'Enter a valid amount.';
    return undefined;
  });
  const total = lines.reduce((a, l) => a + (l.amount ?? 0), 0);
  let formError: string | undefined;
  if (lines.length === 0) formError = 'Add at least one category.';
  else if (total > limit) formError = 'Allocations exceed the spending limit.';
  return { lineErrors, formError };
}

/** Month arithmetic for budgets. */
export function previousMonth(year: number, month: number): { year: number; month: number } {
  return month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 };
}

export function monthIndex(year: number, month: number): number {
  return year * 12 + (month - 1);
}

export interface EditableLine {
  key: string;
  id?: string;
  name: string;
  color: string;
  amountText: string;
  percentText: string;
}

/**
 * Resolves the amount for every draft line in the current allocation mode.
 * Returns null for lines whose input can't be parsed.
 */
export function resolveDraftAmounts(
  mode: 'fixed' | 'percent',
  limit: number,
  lines: readonly EditableLine[],
  parseMoney: (s: string) => number | null,
): { amounts: (number | null)[]; percents: (number | null)[] } {
  if (mode === 'percent') {
    const percents = lines.map((l) => (l.percentText.trim() === '' ? 0 : parsePercent(l.percentText)));
    const valid = percents.every((p) => p !== null);
    const amounts = valid ? amountsFromPercents(limit, percents as number[]) : percents.map((p) => (p === null ? null : Math.floor((limit * p) / 10_000)));
    return { amounts, percents };
  }
  const amounts = lines.map((l) => (l.amountText.trim() === '' ? 0 : parseMoney(l.amountText)));
  return { amounts, percents: amounts.map((a) => (a === null || limit <= 0 ? null : Math.round((a * 10_000) / limit))) };
}
