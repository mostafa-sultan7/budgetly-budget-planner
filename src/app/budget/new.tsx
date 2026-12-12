import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';

import { AllocationEditor, defaultLines, newLine } from '@/components/AllocationEditor';
import { AppText, Button, Card, MonthNavigator, Screen, SectionHeader, TextField } from '@/components/ui';
import { createBudgetWithAllocations, getBudgetForMonth, listCategories } from '@/db/repositories';
import { previousMonth, resolveDraftAmounts, validateAllocations, type EditableLine } from '@/features/budget';
import { useCurrency } from '@/hooks/useSettings';
import { notify } from '@/lib/confirm';
import { formatMonth, parts, todayKey } from '@/lib/date';
import { parseAmount, toInputString } from '@/lib/money';
import type { AllocationMode } from '@/types/models';

export default function NewBudget() {
  const db = useSQLiteContext();
  const params = useLocalSearchParams<{ year?: string; month?: string; copy?: string }>();
  const { currency } = useCurrency();
  const now = parts(todayKey());
  const [ym, setYm] = useState({ year: Number(params.year) || now.year, month: Number(params.month) || now.month });
  const [name, setName] = useState('');
  const [incomeText, setIncomeText] = useState('');
  const [limitText, setLimitText] = useState('');
  const [mode, setMode] = useState<AllocationMode>('percent');
  const [lines, setLines] = useState<EditableLine[]>(defaultLines);
  const [errors, setErrors] = useState<{ income?: string; limit?: string; month?: string }>({});
  const [showLineErrors, setShowLineErrors] = useState(false);
  const [prevAvailable, setPrevAvailable] = useState(false);
  const [saving, setSaving] = useState(false);

  const parse = (s: string) => parseAmount(s, currency.decimals);
  const limit = parse(limitText) ?? 0;
  const { amounts, percents } = resolveDraftAmounts(mode, limit, lines, parse);
  const validation = validateAllocations(limit, lines.map((l, i) => ({ name: l.name, amount: amounts[i] ?? null })));

  const copyPrevious = async (year: number, month: number) => {
    const p = previousMonth(year, month);
    const prev = await getBudgetForMonth(db, p.year, p.month);
    if (!prev) return false;
    const cats = await listCategories(db, prev.id);
    setIncomeText(toInputString(prev.income, currency.decimals));
    setLimitText(toInputString(prev.totalAmount, currency.decimals));
    setMode(prev.allocationMode);
    setLines(
      cats.map((c) => ({
        ...newLine(c.categoryName, c.color),
        amountText: toInputString(c.allocatedAmount, currency.decimals),
        percentText: c.percentBp !== null ? String(c.percentBp / 100) : '',
      })),
    );
    return true;
  };

  useEffect(() => {
    const p = previousMonth(ym.year, ym.month);
    getBudgetForMonth(db, p.year, p.month).then((b) => setPrevAvailable(!!b));
  }, [db, ym]);

  useEffect(() => {
    if (params.copy === '1') void copyPrevious(ym.year, ym.month);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const placeholderName = useMemo(() => formatMonth(ym.year, ym.month), [ym]);

  const onSave = async () => {
    const income = incomeText.trim() ? parse(incomeText) : 0;
    const e: typeof errors = {};
    if (income === null) e.income = 'Enter a valid amount.';
    if (parse(limitText) === null || limit <= 0) e.limit = 'Enter a spending limit greater than zero.';
    else if (income !== null && income > 0 && limit > income) e.limit = 'Your limit is higher than your income. Lower it or raise income.';
    const existing = await getBudgetForMonth(db, ym.year, ym.month);
    if (existing) e.month = 'There is already a budget for this month.';
    setErrors(e);
    setShowLineErrors(true);
    if (Object.keys(e).length || validation.formError || validation.lineErrors.some(Boolean)) return;
    setSaving(true);
    try {
      const id = await createBudgetWithAllocations(
        db,
        { name: name.trim() || placeholderName, month: ym.month, year: ym.year, income: income ?? 0, totalAmount: limit, allocationMode: mode },
        lines.map((l, i) => ({ categoryName: l.name, color: l.color, allocatedAmount: amounts[i] ?? 0, percentBp: mode === 'percent' ? (percents[i] ?? 0) : null })),
      );
      router.replace({ pathname: '/budget/[id]', params: { id } });
    } catch (err) {
      notify('Could not save', err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen bottomInset footer={<Button title="Create budget" size="lg" onPress={onSave} loading={saving} />}>
      <Card>
        <MonthNavigator year={ym.year} month={ym.month} onChange={(year, month) => setYm({ year, month })} />
        {errors.month ? (
          <AppText variant="caption" tone="danger" align="center">
            {errors.month}
          </AppText>
        ) : null}
      </Card>
      {prevAvailable ? (
        <Button
          title="Copy previous month's budget"
          variant="secondary"
          icon="copy-outline"
          onPress={async () => {
            const ok = await copyPrevious(ym.year, ym.month);
            if (!ok) notify('No previous budget found');
          }}
        />
      ) : null}
      <TextField label="Budget name" value={name} onChangeText={setName} placeholder={placeholderName} maxLength={40} />
      <TextField label="Monthly income" value={incomeText} onChangeText={setIncomeText} keyboardType="decimal-pad" prefix={currency.symbol} placeholder="0" error={errors.income} helper="What you expect to earn this month." />
      <TextField label="Spending limit" value={limitText} onChangeText={setLimitText} keyboardType="decimal-pad" prefix={currency.symbol} placeholder="0" error={errors.limit} helper="The most you plan to spend. Income above this is planned savings." />
      <View style={{ gap: 8 }}>
        <SectionHeader title="Categories" />
        <AllocationEditor
          limit={limit}
          currency={currency}
          mode={mode}
          onModeChange={(m) => {
            // Carry values across modes so nothing is lost.
            if (m === 'fixed') setLines(lines.map((l, i) => ({ ...l, amountText: amounts[i] != null ? toInputString(amounts[i]!, currency.decimals) : l.amountText })));
            else setLines(lines.map((l, i) => ({ ...l, percentText: percents[i] != null ? String(percents[i]! / 100) : l.percentText })));
            setMode(m);
          }}
          lines={lines}
          onChange={setLines}
          amounts={amounts}
          lineErrors={showLineErrors ? validation.lineErrors : []}
          formError={showLineErrors ? validation.formError : undefined}
        />
      </View>
    </Screen>
  );
}
