import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import React from 'react';
import { View } from 'react-native';

import { CategoryProgressRow, PlanStrip, SummaryCard } from '@/components/BudgetWidgets';
import { AppText, Button, Card, Divider, EmptyState, IconButton, ListRow, LoadingView, Row, Screen, SectionHeader } from '@/components/ui';
import { deleteBudget, getBudget, listBudgetExpenses, listCategories } from '@/db/repositories';
import { summarizeBudget } from '@/features/budget';
import { useFocusData } from '@/hooks/useAsync';
import { useCurrency } from '@/hooks/useSettings';
import { confirmDestructive } from '@/lib/confirm';
import { formatDate, formatMonth } from '@/lib/date';
import { formatMoney } from '@/lib/money';

export default function BudgetDetails() {
  const db = useSQLiteContext();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { code } = useCurrency();
  const { data, loading } = useFocusData(async () => {
    const budget = await getBudget(db, id);
    if (!budget) return null;
    const [categories, recent] = await Promise.all([listCategories(db, id), listBudgetExpenses(db, id, 8)]);
    return { budget, categories, recent };
  }, [db, id]);

  if (loading) return <LoadingView />;
  if (!data) {
    return (
      <Screen>
        <EmptyState icon="alert-circle-outline" title="Budget not found" actionLabel="Go back" onAction={() => router.back()} />
      </Screen>
    );
  }
  const { budget, categories, recent } = data;
  const summary = summarizeBudget(budget.totalAmount, budget.income, categories.map((c) => ({ allocated: c.allocatedAmount, spent: c.spentAmount })));

  return (
    <>
      <Stack.Screen
        options={{
          title: budget.name,
          headerRight: () => <IconButton icon="options-outline" accessibilityLabel="Budget settings" onPress={() => router.push({ pathname: '/budget/settings', params: { id } })} />,
        }}
      />
      <Screen>
        {budget.name !== formatMonth(budget.year, budget.month) ? <AppText tone="muted">{formatMonth(budget.year, budget.month)}</AppText> : null}
        <SummaryCard summary={summary} currency={code} />
        <PlanStrip summary={summary} income={budget.income} currency={code} />
        {summary.overAllocated ? (
          <Card tone="alt">
            <AppText tone="danger" variant="label">
              Allocations are {formatMoney(-summary.unallocated, code)} more than the spending limit.
            </AppText>
          </Card>
        ) : null}
        {summary.overCount ? (
          <Card tone="alt">
            <AppText tone="danger" variant="label">
              {summary.overCount} categor{summary.overCount === 1 ? 'y is' : 'ies are'} over budget.
            </AppText>
          </Card>
        ) : null}

        <Row>
          <Button title="Add expense" icon="add" style={{ flex: 1 }} disabled={!categories.length} onPress={() => router.push({ pathname: '/expense/edit', params: { budgetId: id } })} />
          <Button title="Edit limits" variant="secondary" icon="create-outline" style={{ flex: 1 }} onPress={() => router.push({ pathname: '/budget/categories', params: { id } })} />
        </Row>

        <SectionHeader title="Planned vs actual" />
        <Card>
          {categories.length === 0 ? (
            <EmptyState icon="pie-chart-outline" title="No categories" message="Add categories to allocate your spending limit." actionLabel="Add categories" onAction={() => router.push({ pathname: '/budget/categories', params: { id } })} />
          ) : (
            categories.map((c, i) => (
              <View key={c.id}>
                {i ? <Divider /> : null}
                <CategoryProgressRow category={c} currency={code} onPress={() => router.push({ pathname: '/category/[id]', params: { id: c.id } })} />
              </View>
            ))
          )}
        </Card>

        <SectionHeader title="Recent expenses" />
        <Card>
          {recent.length === 0 ? (
            <AppText tone="muted">No expenses recorded for this budget yet.</AppText>
          ) : (
            recent.map((e, i) => (
              <View key={e.id}>
                {i ? <Divider /> : null}
                <ListRow
                  title={e.note || e.categoryName}
                  subtitle={`${e.categoryName} · ${formatDate(e.date, 'short')}`}
                  leading={<View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: e.color }} />}
                  rightText={formatMoney(e.amount, code)}
                  onPress={() => router.push({ pathname: '/expense/edit', params: { budgetId: id, id: e.id } })}
                />
              </View>
            ))
          )}
        </Card>

        <Button
          title="Delete budget"
          variant="danger"
          icon="trash-outline"
          onPress={async () => {
            if (await confirmDestructive('Delete budget?', `${budget.name}, its categories and all recorded expenses will be removed.`)) {
              await deleteBudget(db, id);
              router.back();
            }
          }}
        />
      </Screen>
    </>
  );
}
