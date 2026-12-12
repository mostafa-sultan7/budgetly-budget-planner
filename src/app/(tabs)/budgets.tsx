import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import React from 'react';
import { View } from 'react-native';

import { AppText, Card, EmptyState, Fab, LoadingView, ProgressBar, Screen } from '@/components/ui';
import { listBudgets } from '@/db/repositories';
import { useFocusData } from '@/hooks/useAsync';
import { useCurrency } from '@/hooks/useSettings';
import { formatMonth } from '@/lib/date';
import { formatMoney, formatPercent } from '@/lib/money';
import { useTheme } from '@/theme/ThemeProvider';

export default function Budgets() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const { code } = useCurrency();
  const { data, loading } = useFocusData(() => listBudgets(db), [db]);
  if (loading || !data) return <LoadingView />;

  return (
    <View style={{ flex: 1 }}>
      <Screen contentStyle={{ paddingBottom: 110 }}>
        {data.length === 0 ? (
          <EmptyState icon="calendar-outline" title="No budgets yet" message="Create a budget for any month. You can copy it forward later." actionLabel="Create budget" onAction={() => router.push('/budget/new')} />
        ) : (
          data.map((b) => {
            const used = b.totalAmount ? b.spent / b.totalAmount : 0;
            const over = b.spent > b.totalAmount;
            return (
              <Card key={b.id} onPress={() => router.push({ pathname: '/budget/[id]', params: { id: b.id } })} accessibilityLabel={`${b.name}, ${formatPercent(used)} used`}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
                  <View style={{ flex: 1 }}>
                    <AppText variant="subheading">{b.name}</AppText>
                    <AppText variant="caption" tone="muted">
                      {formatMonth(b.year, b.month)} · {b.categoryCount} categories
                    </AppText>
                  </View>
                  <AppText variant="label" tone={over ? 'danger' : 'muted'}>
                    {formatPercent(used)}
                  </AppText>
                </View>
                <View style={{ marginVertical: 10 }}>
                  <ProgressBar value={used} color={over ? colors.danger : used >= 0.8 ? colors.warning : colors.primary} />
                </View>
                <AppText variant="caption" tone="muted">
                  {formatMoney(b.spent, code)} spent of {formatMoney(b.totalAmount, code)}
                </AppText>
              </Card>
            );
          })
        )}
      </Screen>
      <Fab accessibilityLabel="Create budget" onPress={() => router.push('/budget/new')} />
    </View>
  );
}
