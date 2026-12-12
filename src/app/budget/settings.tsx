import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import React, { useEffect, useState } from 'react';

import { AppText, Button, Card, LoadingView, Screen, TextField } from '@/components/ui';
import { getBudget, listCategories, saveAllocations, saveBudget } from '@/db/repositories';
import { amountsFromPercents } from '@/features/budget';
import { useCurrency } from '@/hooks/useSettings';
import { notify } from '@/lib/confirm';
import { formatMonth } from '@/lib/date';
import { formatMoney, parseAmount, toInputString } from '@/lib/money';
import type { BudgetWithTotals } from '@/types/models';

export default function BudgetSettings() {
  const db = useSQLiteContext();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { currency } = useCurrency();
  const [budget, setBudget] = useState<BudgetWithTotals | null>(null);
  const [name, setName] = useState('');
  const [ym, setYm] = useState({ year: 2000, month: 1 });
  const [incomeText, setIncomeText] = useState('');
  const [limitText, setLimitText] = useState('');
  const [errors, setErrors] = useState<{ income?: string; limit?: string; month?: string }>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getBudget(db, id).then((b) => {
      if (!b) return;
      setBudget(b);
      setName(b.name);
      setYm({ year: b.year, month: b.month });
      setIncomeText(toInputString(b.income, currency.decimals));
      setLimitText(toInputString(b.totalAmount, currency.decimals));
    });
  }, [db, id, currency.decimals]);

  if (!budget) return <LoadingView />;

  const onSave = async () => {
    const income = incomeText.trim() ? parseAmount(incomeText, currency.decimals) : 0;
    const limit = parseAmount(limitText, currency.decimals);
    const e: typeof errors = {};
    if (income === null) e.income = 'Enter a valid amount.';
    if (limit === null || limit <= 0) e.limit = 'Enter a spending limit greater than zero.';
    else if (budget.allocationMode === 'fixed' && budget.allocated > limit)
      e.limit = `Your categories already allocate ${formatMoney(budget.allocated, currency.code)}. Lower those first or choose a higher limit.`;
    setErrors(e);
    if (Object.keys(e).length) return;
    setSaving(true);
    try {
      await saveBudget(db, { id, name: name.trim() || budget.name, month: ym.month, year: ym.year, income: income!, totalAmount: limit!, allocationMode: budget.allocationMode });
      if (budget.allocationMode === 'percent' && limit !== budget.totalAmount) {
        const cats = await listCategories(db, id);
        const amounts = amountsFromPercents(limit!, cats.map((c) => c.percentBp ?? 0));
        await saveAllocations(db, id, 'percent', cats.map((c, i) => ({ id: c.id, categoryName: c.categoryName, color: c.color, allocatedAmount: amounts[i] ?? 0, percentBp: c.percentBp ?? 0 })));
      }
      router.back();
    } catch (err) {
      setErrors({ month: err instanceof Error ? err.message : String(err) });
      notify('Could not save', err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen bottomInset footer={<Button title="Save" size="lg" onPress={onSave} loading={saving} />}>
      <Card tone="alt">
        <AppText variant="label" tone="muted">
          Month
        </AppText>
        <AppText variant="subheading">{formatMonth(ym.year, ym.month)}</AppText>
        {errors.month ? (
          <AppText variant="caption" tone="danger">
            {errors.month}
          </AppText>
        ) : null}
      </Card>
      <TextField label="Budget name" value={name} onChangeText={setName} maxLength={40} />
      <TextField label="Monthly income" value={incomeText} onChangeText={setIncomeText} keyboardType="decimal-pad" prefix={currency.symbol} error={errors.income} />
      <TextField
        label="Spending limit"
        value={limitText}
        onChangeText={setLimitText}
        keyboardType="decimal-pad"
        prefix={currency.symbol}
        error={errors.limit}
        helper={budget.allocationMode === 'percent' ? 'Category amounts are recalculated from their percentages.' : undefined}
      />
    </Screen>
  );
}
