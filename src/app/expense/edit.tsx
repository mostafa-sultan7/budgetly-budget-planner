import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import React, { useEffect, useState } from 'react';

import { Button, DateField, LoadingView, Screen, SelectField, TextField } from '@/components/ui';
import { deleteExpense, getBudget, getExpense, listCategories, saveExpense } from '@/db/repositories';
import { useCurrency } from '@/hooks/useSettings';
import { confirmDestructive, notify } from '@/lib/confirm';
import { endOfMonth, todayKey } from '@/lib/date';
import { parseAmount, toInputString } from '@/lib/money';
import type { BudgetCategory } from '@/types/models';

export default function EditExpense() {
  const db = useSQLiteContext();
  const { budgetId, categoryId, id } = useLocalSearchParams<{ budgetId: string; categoryId?: string; id?: string }>();
  const { currency } = useCurrency();
  const [categories, setCategories] = useState<BudgetCategory[] | null>(null);
  const [range, setRange] = useState<{ from: string; to: string }>({ from: '1970-01-01', to: '9999-12-31' });
  const [catId, setCatId] = useState<string | null>(categoryId ?? null);
  const [amountText, setAmountText] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(todayKey());
  const [errors, setErrors] = useState<{ amount?: string; category?: string; date?: string }>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      const [b, cats] = await Promise.all([getBudget(db, budgetId), listCategories(db, budgetId)]);
      if (b) {
        const from = `${b.year}-${String(b.month).padStart(2, '0')}-01`;
        const to = endOfMonth(from);
        setRange({ from, to });
        const t = todayKey();
        setDate(t < from ? from : t > to ? to : t);
      }
      if (id) {
        const e = await getExpense(db, id);
        if (e) {
          setCatId(e.budgetCategoryId);
          setAmountText(toInputString(e.amount, currency.decimals));
          setNote(e.note);
          setDate(e.date);
        }
      }
      setCategories(cats);
    })();
  }, [db, budgetId, id, currency.decimals]);

  if (!categories) return <LoadingView />;

  const onSave = async () => {
    const amount = parseAmount(amountText, currency.decimals);
    const e: typeof errors = {};
    if (amount === null || amount <= 0) e.amount = 'Enter an amount greater than zero.';
    if (!catId) e.category = 'Choose a category.';
    if (date < range.from || date > range.to) e.date = 'Pick a date inside this budget month.';
    setErrors(e);
    if (Object.keys(e).length) return;
    setSaving(true);
    try {
      await saveExpense(db, { id, budgetCategoryId: catId!, amount: amount!, note, date });
      router.back();
    } catch (err) {
      notify('Could not save', err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Stack.Screen options={{ title: id ? 'Edit expense' : 'Add expense' }} />
      <Screen bottomInset footer={<Button title={id ? 'Save changes' : 'Add expense'} size="lg" onPress={onSave} loading={saving} />}>
        <TextField label="Amount spent" value={amountText} onChangeText={setAmountText} keyboardType="decimal-pad" prefix={currency.symbol} placeholder="0" error={errors.amount} autoFocus={!id} style={{ fontSize: 22, fontWeight: '600' }} />
        <SelectField label="Category" value={catId} onChange={setCatId} error={errors.category} options={categories.map((c) => ({ value: c.id, label: c.categoryName, icon: 'ellipse', color: c.color }))} />
        <DateField label="Date" value={date} onChange={setDate} minDate={range.from} maxDate={range.to} error={errors.date} />
        <TextField label="Note (optional)" value={note} onChangeText={setNote} placeholder="e.g. Weekly groceries" maxLength={80} />
        {id ? (
          <Button
            title="Delete expense"
            variant="danger"
            icon="trash-outline"
            onPress={async () => {
              if (await confirmDestructive('Delete expense?', 'This expense will be removed.')) {
                await deleteExpense(db, id);
                router.back();
              }
            }}
          />
        ) : null}
      </Screen>
    </>
  );
}
