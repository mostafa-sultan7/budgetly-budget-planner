import {
  amountsFromPercents,
  categoryStatus,
  formatBp,
  parsePercent,
  percentsFromAmounts,
  previousMonth,
  summarizeBudget,
  validateAllocations,
} from '../budget';

describe('categoryStatus', () => {
  it('classifies spending against allocation', () => {
    expect(categoryStatus(1000, 0)).toBe('ok');
    expect(categoryStatus(1000, 799)).toBe('ok');
    expect(categoryStatus(1000, 800)).toBe('warning');
    expect(categoryStatus(1000, 1000)).toBe('warning');
    expect(categoryStatus(1000, 1001)).toBe('over');
    expect(categoryStatus(0, 5)).toBe('unplanned');
    expect(categoryStatus(0, 0)).toBe('ok');
  });
});

describe('summarizeBudget', () => {
  it('separates allocated money from actual spending', () => {
    const s = summarizeBudget(200000, 300000, [
      { allocated: 100000, spent: 50000 },
      { allocated: 50000, spent: 45000 },
      { allocated: 20000, spent: 30000 },
    ]);
    expect(s).toMatchObject({
      allocated: 170000,
      unallocated: 30000,
      spent: 125000,
      remaining: 75000,
      overAllocated: false,
      overspent: false,
      overCount: 1,
      warningCount: 1,
      plannedSavings: 100000,
    });
    expect(s.utilization).toBeCloseTo(0.625);
  });
  it('handles a zero limit', () => {
    expect(summarizeBudget(0, 0, []).utilization).toBe(0);
  });
});

describe('percent allocation', () => {
  it('produces exact totals at 100%', () => {
    const a = amountsFromPercents(100001, [3333, 3333, 3334]);
    expect(a.reduce((x, y) => x + y)).toBe(100001);
  });
  it('never exceeds the planned portion below 100%', () => {
    expect(amountsFromPercents(999, [5000, 2500])).toEqual([499, 249]);
  });
  it('converts amounts back to basis points', () => {
    expect(percentsFromAmounts(200000, [50000, 150000])).toEqual([2500, 7500]);
    expect(percentsFromAmounts(0, [1])).toEqual([0]);
  });
  it('parses and formats percents', () => {
    expect(parsePercent('12.5')).toBe(1250);
    expect(parsePercent('100')).toBe(10000);
    expect(parsePercent('7%')).toBe(700);
    expect(parsePercent('100.01')).toBeNull();
    expect(parsePercent('abc')).toBeNull();
    expect(formatBp(1250)).toBe('12.5%');
    expect(formatBp(3000)).toBe('30%');
  });
});

describe('validateAllocations', () => {
  it('flags missing, duplicate and over-limit lines', () => {
    const r = validateAllocations(1000, [
      { name: 'Food', amount: 600 },
      { name: 'food', amount: 300 },
      { name: '', amount: 10 },
      { name: 'Fun', amount: null },
    ]);
    expect(r.lineErrors).toEqual([undefined, 'Duplicate category name.', 'Name is required.', 'Enter a valid amount.']);
    expect(r.formError).toBeUndefined();
    expect(validateAllocations(1000, [{ name: 'A', amount: 1001 }]).formError).toMatch(/exceed/);
    expect(validateAllocations(1000, []).formError).toMatch(/at least one/);
  });
});

describe('previousMonth', () => {
  it('wraps around the year', () => {
    expect(previousMonth(2025, 1)).toEqual({ year: 2024, month: 12 });
    expect(previousMonth(2025, 6)).toEqual({ year: 2025, month: 5 });
  });
});

import { resolveDraftAmounts } from '../budget';
import { parseAmount } from '@/lib/money';

describe('resolveDraftAmounts', () => {
  const line = (amountText: string, percentText: string) => ({ key: amountText + percentText, name: 'x', color: '#000', amountText, percentText });
  it('computes amounts from percents', () => {
    const r = resolveDraftAmounts('percent', 100000, [line('', '60'), line('', '40')], (s) => parseAmount(s));
    expect(r.amounts).toEqual([60000, 40000]);
  });
  it('parses fixed amounts and reports invalid ones', () => {
    const r = resolveDraftAmounts('fixed', 100000, [line('250', ''), line('abc', '')], (s) => parseAmount(s));
    expect(r.amounts).toEqual([25000, null]);
    expect(r.percents[0]).toBe(2500);
  });
});
