import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import React from 'react';
import { View } from 'react-native';

import { CategoryProgressRow } from '@/components/BudgetWidgets';
import { AppText, Button, Card, Divider, EmptyState, ListRow, LoadingView, Screen, SectionHeader } from '@/components/ui';
import { getCategory, listExpenses } from '@/db/repositories';
import { formatBp } from '@/features/budget';
import { useFocusData } from '@/hooks/useAsync';
import { useCurrency } from '@/hooks/useSettings';
import { formatDate } from '@/lib/date';
import { formatMoney } from '@/lib/money';

export default function CategoryDetails() {
  const db = useSQLiteContext();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { code } = useCurrency();
  const { data, loading } = useFocusData(async () => {
    const category = await getCategory(db, id);
    if (!category) return null;
    return { category, expenses: await listExpenses(db, id) };
  }, [db, id]);

  if (loading) return <LoadingView />;
  if (!data) return <Screen><EmptyState icon="alert-circle-outline" title="Category not found" actionLabel="Go back" onAction={() => router.back()} /></Screen>;
  const { category, expenses } = data;

  return (
    <>
      <Stack.Screen options={{ title: category.categoryName }} />
      <Screen>
        <Card>
          <CategoryProgressRow category={category} currency={code} />
          {category.percentBp !== null ? (
            <AppText variant="caption" tone="muted">
              {formatBp(category.percentBp)} of the spending limit
            </AppText>
          ) : null}
        </Card>
        <Button title="Add expense" icon="add" onPress={() => router.push({ pathname: '/expense/edit', params: { budgetId: category.budgetId, categoryId: id } })} />
        <SectionHeader title={`Expenses (${expenses.length})`} />
        <Card>
          {expenses.length === 0 ? (
            <AppText tone="muted">Nothing spent in this category yet.</AppText>
          ) : (
            expenses.map((e, i) => (
              <View key={e.id}>
                {i ? <Divider /> : null}
                <ListRow
                  title={e.note || 'Expense'}
                  subtitle={formatDate(e.date)}
                  rightText={formatMoney(e.amount, code)}
                  chevron
                  onPress={() => router.push({ pathname: '/expense/edit', params: { budgetId: category.budgetId, id: e.id } })}
                />
              </View>
            ))
          )}
        </Card>
      </Screen>
    </>
  );
}
