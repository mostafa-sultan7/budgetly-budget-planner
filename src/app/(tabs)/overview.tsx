import { useSQLiteContext } from 'expo-sqlite';
import React, { useState } from 'react';
import { View } from 'react-native';

import { AppText, BarChart, Card, Chip, ChipRow, Divider, EmptyState, Legend, LoadingView, Row, Screen, SectionHeader, StatCard } from '@/components/ui';
import { listBudgets, listCategories } from '@/db/repositories';
import { categoryStatus } from '@/features/budget';
import { useFocusData } from '@/hooks/useAsync';
import { useCurrency } from '@/hooks/useSettings';
import { MONTH_SHORT } from '@/lib/date';
import { formatMoney, formatPercent } from '@/lib/money';
import { useTheme } from '@/theme/ThemeProvider';

export default function Overview() {
  const db = useSQLiteContext();
  const { colors, spacing } = useTheme();
  const { code } = useCurrency();
  const [selected, setSelected] = useState<string | null>(null);

  const { data, loading } = useFocusData(async () => {
    const budgets = await listBudgets(db);
    const active = budgets.find((b) => b.id === selected) ?? budgets[0] ?? null;
    const categories = active ? await listCategories(db, active.id) : [];
    return { budgets, active, categories };
  }, [db, selected]);

  if (loading && !data) return <LoadingView />;
  if (!data || data.budgets.length === 0) {
    return (
      <Screen>
        <EmptyState icon="stats-chart-outline" title="Nothing to compare yet" message="Create a budget and record a few expenses to see how planned amounts compare with actual spending." />
      </Screen>
    );
  }

  const recent = [...data.budgets].slice(0, 6).reverse();
  const totalPlanned = data.budgets.reduce((a, b) => a + b.totalAmount, 0);
  const totalSpent = data.budgets.reduce((a, b) => a + b.spent, 0);
  const within = data.budgets.filter((b) => b.spent <= b.totalAmount).length;
  const active = data.active!;
  const activeUsed = active.totalAmount ? active.spent / active.totalAmount : 0;

  return (
    <Screen>
      <Row wrap>
        <StatCard label="Months within limit" value={`${within} / ${data.budgets.length}`} icon="checkmark-circle" tone={within === data.budgets.length ? 'success' : 'default'} />
        <StatCard label="Avg utilization" value={formatPercent(totalPlanned ? totalSpent / totalPlanned : 0)} icon="speedometer" />
      </Row>

      <SectionHeader title="Monthly budget performance" />
      <Card>
        <BarChart
          data={recent.map((b) => ({ label: `${MONTH_SHORT[b.month - 1]}`, value: b.spent, compare: b.totalAmount, color: b.spent > b.totalAmount ? colors.danger : colors.primary }))}
          formatValue={(v) => formatMoney(v, code, { compact: true })}
          showValues
          accessibilityLabel={`Spent versus limit for the last ${recent.length} budgets: ${recent.map((b) => `${b.name} ${formatMoney(b.spent, code)} of ${formatMoney(b.totalAmount, code)}`).join(', ')}`}
        />
        <View style={{ marginTop: spacing.sm }}>
          <Legend
            items={[
              { label: 'Actual spending', color: colors.primary },
              { label: 'Spending limit (planned)', color: colors.surfaceAlt },
              { label: 'Over limit', color: colors.danger },
            ]}
          />
        </View>
      </Card>

      <SectionHeader title="Category comparison" />
      <ChipRow>
        {data.budgets.map((b) => (
          <Chip key={b.id} label={b.name} selected={b.id === active.id} onPress={() => setSelected(b.id)} />
        ))}
      </ChipRow>
      <Card>
        <AppText variant="label" tone="muted">
          {active.name}: {formatPercent(activeUsed)} of limit used
        </AppText>
        {data.categories.length ? (
          <>
            <View style={{ height: spacing.md }} />
            <BarChart
              height={200}
              data={data.categories.map((c) => ({ label: c.categoryName.slice(0, 6), value: c.spentAmount, compare: c.allocatedAmount, color: categoryStatus(c.allocatedAmount, c.spentAmount) === 'over' ? colors.danger : c.color }))}
              formatValue={(v) => formatMoney(v, code, { compact: true })}
              accessibilityLabel={`Planned versus actual per category for ${active.name}`}
            />
            <Divider />
            {data.categories.map((c) => {
              const diff = c.allocatedAmount - c.spentAmount;
              return (
                <View key={c.id} style={{ flexDirection: 'row', paddingVertical: 8, gap: 8, alignItems: 'center' }}>
                  <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: c.color }} />
                  <AppText style={{ flex: 1 }} numberOfLines={1}>
                    {c.categoryName}
                  </AppText>
                  <AppText variant="caption" tone="muted">
                    {formatMoney(c.spentAmount, code)} / {formatMoney(c.allocatedAmount, code)}
                  </AppText>
                  <AppText variant="label" tone={diff < 0 ? 'danger' : 'success'} style={{ minWidth: 70, textAlign: 'right' }}>
                    {diff < 0 ? '−' : '+'}
                    {formatMoney(Math.abs(diff), code, { compact: true })}
                  </AppText>
                </View>
              );
            })}
          </>
        ) : (
          <AppText tone="muted">This budget has no categories.</AppText>
        )}
      </Card>
    </Screen>
  );
}
