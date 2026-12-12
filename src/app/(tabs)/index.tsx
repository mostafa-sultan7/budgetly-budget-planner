import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import React, { useState } from 'react';
import { View } from 'react-native';

import { CategoryProgressRow, PlanStrip, SummaryCard } from '@/components/BudgetWidgets';
import { AppText, Button, Card, Divider, EmptyState, Fab, LoadingView, MonthNavigator, Screen, SectionHeader } from '@/components/ui';
import { getBudgetForMonth, listCategories } from '@/db/repositories';
import { categoryStatus, previousMonth, summarizeBudget } from '@/features/budget';
import { useFocusData } from '@/hooks/useAsync';
import { useCurrency } from '@/hooks/useSettings';
import { formatMonth, parts, todayKey } from '@/lib/date';
import { formatMoney } from '@/lib/money';
import { useTheme } from '@/theme/ThemeProvider';

export default function Dashboard() {
  const db = useSQLiteContext();
  const { colors, spacing } = useTheme();
  const { code } = useCurrency();
  const now = parts(todayKey());
  const [ym, setYm] = useState({ year: now.year, month: now.month });

  const { data, loading } = useFocusData(async () => {
    const budget = await getBudgetForMonth(db, ym.year, ym.month);
    const prev = previousMonth(ym.year, ym.month);
    const previous = budget ? null : await getBudgetForMonth(db, prev.year, prev.month);
    const categories = budget ? await listCategories(db, budget.id) : [];
    return { budget, previous, categories };
  }, [db, ym.year, ym.month]);

  if (loading && !data) return <LoadingView />;
  const budget = data?.budget ?? null;
  const categories = data?.categories ?? [];

  if (!budget) {
    return (
      <Screen>
        <MonthNavigator year={ym.year} month={ym.month} onChange={(year, month) => setYm({ year, month })} />
        <Card>
          <EmptyState
            icon="wallet-outline"
            title={`No budget for ${formatMonth(ym.year, ym.month)}`}
            message="Set your income and spending limit, then split it across categories."
            actionLabel="Create budget"
            onAction={() => router.push({ pathname: '/budget/new', params: { year: String(ym.year), month: String(ym.month) } })}
          />
          {data?.previous ? (
            <Button
              title={`Copy ${data.previous.name}`}
              variant="secondary"
              icon="copy-outline"
              onPress={() => router.push({ pathname: '/budget/new', params: { year: String(ym.year), month: String(ym.month), copy: '1' } })}
            />
          ) : null}
        </Card>
      </Screen>
    );
  }

  const summary = summarizeBudget(budget.totalAmount, budget.income, categories.map((c) => ({ allocated: c.allocatedAmount, spent: c.spentAmount })));
  const attention = categories
    .map((c) => ({ c, s: categoryStatus(c.allocatedAmount, c.spentAmount) }))
    .filter((x) => x.s !== 'ok')
    .sort((a, b) => (a.s === 'over' ? -1 : 1) - (b.s === 'over' ? -1 : 1));

  return (
    <View style={{ flex: 1 }}>
      <Screen contentStyle={{ paddingBottom: 110 }}>
        <MonthNavigator year={ym.year} month={ym.month} onChange={(year, month) => setYm({ year, month })} />
        <SummaryCard summary={summary} currency={code} title={budget.name} />
        <PlanStrip summary={summary} income={budget.income} currency={code} />

        {attention.length ? (
          <Card tone="alt">
            <View style={{ gap: spacing.sm }}>
              <AppText variant="subheading">Needs attention</AppText>
              {attention.map(({ c, s }) => (
                <AppText key={c.id} variant="label" color={s === 'warning' ? colors.warning : colors.danger}>
                  {s === 'warning'
                    ? `${c.categoryName}: ${formatMoney(c.allocatedAmount - c.spentAmount, code)} left`
                    : `${c.categoryName}: ${formatMoney(c.spentAmount - c.allocatedAmount, code)} over`}
                </AppText>
              ))}
            </View>
          </Card>
        ) : null}

        <SectionHeader title="Categories" actionLabel="Details" onAction={() => router.push({ pathname: '/budget/[id]', params: { id: budget.id } })} />
        <Card>
          {categories.map((c, i) => (
            <View key={c.id}>
              {i ? <Divider /> : null}
              <CategoryProgressRow category={c} currency={code} onPress={() => router.push({ pathname: '/category/[id]', params: { id: c.id } })} />
            </View>
          ))}
          {categories.length === 0 ? <AppText tone="muted">No categories yet.</AppText> : null}
        </Card>
      </Screen>
      {categories.length ? <Fab accessibilityLabel="Add expense" onPress={() => router.push({ pathname: '/expense/edit', params: { budgetId: budget.id } })} /> : null}
    </View>
  );
}
