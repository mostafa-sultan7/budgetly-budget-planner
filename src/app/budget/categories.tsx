import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import React, { useEffect, useState } from 'react';

import { AllocationEditor, newLine } from '@/components/AllocationEditor';
import { AppText, Button, LoadingView, Screen } from '@/components/ui';
import { getBudget, listCategories, saveAllocations } from '@/db/repositories';
import { resolveDraftAmounts, validateAllocations, type EditableLine } from '@/features/budget';
import { useCurrency } from '@/hooks/useSettings';
import { confirmDestructive, notify } from '@/lib/confirm';
import { parseAmount, toInputString } from '@/lib/money';
import type { AllocationMode, BudgetCategory } from '@/types/models';

export default function BudgetCategories() {
  const db = useSQLiteContext();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { currency } = useCurrency();
  const [limit, setLimit] = useState<number | null>(null);
  const [mode, setMode] = useState<AllocationMode>('fixed');
  const [lines, setLines] = useState<EditableLine[]>([]);
  const [original, setOriginal] = useState<BudgetCategory[]>([]);
  const [showErrors, setShowErrors] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      const b = await getBudget(db, id);
      const cats = await listCategories(db, id);
      if (!b) return;
      setMode(b.allocationMode);
      setOriginal(cats);
      setLines(
        cats.map((c) => ({
          ...newLine(c.categoryName, c.color),
          id: c.id,
          amountText: toInputString(c.allocatedAmount, currency.decimals),
          percentText: c.percentBp !== null ? String(c.percentBp / 100) : String(b.totalAmount ? Math.round((c.allocatedAmount * 10000) / b.totalAmount) / 100 : 0),
        })),
      );
      setLimit(b.totalAmount);
    })();
  }, [db, id, currency.decimals]);

  if (limit === null) return <LoadingView />;

  const parse = (s: string) => parseAmount(s, currency.decimals);
  const { amounts, percents } = resolveDraftAmounts(mode, limit, lines, parse);
  const validation = validateAllocations(limit, lines.map((l, i) => ({ name: l.name, amount: amounts[i] ?? null })));

  const onSave = async () => {
    setShowErrors(true);
    if (validation.formError || validation.lineErrors.some(Boolean)) return;
    const kept = new Set(lines.map((l) => l.id).filter(Boolean));
    const removedWithSpending = original.filter((o) => !kept.has(o.id) && o.spentAmount > 0);
    if (removedWithSpending.length) {
      const ok = await confirmDestructive(
        'Remove categories with expenses?',
        `${removedWithSpending.map((c) => c.categoryName).join(', ')} ha${removedWithSpending.length === 1 ? 's' : 've'} recorded expenses that will also be deleted.`,
        'Remove',
      );
      if (!ok) return;
    }
    setSaving(true);
    try {
      await saveAllocations(
        db,
        id,
        mode,
        lines.map((l, i) => ({ id: l.id, categoryName: l.name, color: l.color, allocatedAmount: amounts[i] ?? 0, percentBp: mode === 'percent' ? (percents[i] ?? 0) : null })),
      );
      router.back();
    } catch (e) {
      notify('Could not save', e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen bottomInset footer={<Button title="Save allocations" size="lg" onPress={onSave} loading={saving} />}>
      <AppText tone="muted">Planned amounts only. Expenses you've recorded stay as they are.</AppText>
      <AllocationEditor
        limit={limit}
        currency={currency}
        mode={mode}
        onModeChange={(m) => {
          if (m === 'fixed') setLines(lines.map((l, i) => ({ ...l, amountText: amounts[i] != null ? toInputString(amounts[i]!, currency.decimals) : l.amountText })));
          else setLines(lines.map((l, i) => ({ ...l, percentText: percents[i] != null ? String(percents[i]! / 100) : l.percentText })));
          setMode(m);
        }}
        lines={lines}
        onChange={setLines}
        amounts={amounts}
        lineErrors={showErrors ? validation.lineErrors : []}
        formError={showErrors ? validation.formError : undefined}
      />
    </Screen>
  );
}
