import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, View } from 'react-native';

import { AppText, Badge, Card, ProgressBar, Ring } from '@/components/ui';
import { categoryStatus, type BudgetSummary } from '@/features/budget';
import { formatMoney, formatPercent } from '@/lib/money';
import { useTheme } from '@/theme/ThemeProvider';
import type { BudgetCategory } from '@/types/models';

export function statusColor(colors: ReturnType<typeof useTheme>['colors'], status: ReturnType<typeof categoryStatus>, base: string) {
  if (status === 'over' || status === 'unplanned') return colors.danger;
  if (status === 'warning') return colors.warning;
  return base;
}

export function CategoryProgressRow({ category, currency, onPress }: { category: BudgetCategory; currency: string; onPress?: () => void }) {
  const { colors, spacing } = useTheme();
  const status = categoryStatus(category.allocatedAmount, category.spentAmount);
  const left = category.allocatedAmount - category.spentAmount;
  const used = category.allocatedAmount > 0 ? category.spentAmount / category.allocatedAmount : category.spentAmount > 0 ? 1 : 0;
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole="button"
      accessibilityLabel={`${category.categoryName}: spent ${formatMoney(category.spentAmount, currency)} of ${formatMoney(category.allocatedAmount, currency)} planned`}
      style={({ pressed }) => ({ paddingVertical: spacing.md, gap: spacing.sm, opacity: pressed ? 0.7 : 1 })}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: category.color }} />
        <AppText variant="subheading" style={{ flex: 1 }} numberOfLines={1}>
          {category.categoryName}
        </AppText>
        {status === 'over' ? <Badge label="Over" tone="danger" /> : status === 'warning' ? <Badge label="Near limit" tone="warning" /> : status === 'unplanned' ? <Badge label="Unplanned" tone="danger" /> : null}
        {onPress ? <Ionicons name="chevron-forward" size={16} color={colors.textSubtle} /> : null}
      </View>
      <ProgressBar value={used} color={statusColor(colors, status, category.color)} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <AppText variant="caption" tone="muted">
          Spent {formatMoney(category.spentAmount, currency)} of {formatMoney(category.allocatedAmount, currency)}
        </AppText>
        <AppText variant="caption" tone={left < 0 ? 'danger' : 'muted'} weight="600">
          {left < 0 ? `${formatMoney(-left, currency)} over` : `${formatMoney(left, currency)} left`}
        </AppText>
      </View>
    </Pressable>
  );
}

export function SummaryCard({ summary, currency, title }: { summary: BudgetSummary; currency: string; title?: string }) {
  const { colors, spacing } = useTheme();
  const tone = summary.overspent ? colors.danger : summary.utilization >= 0.8 ? colors.warning : colors.primary;
  return (
    <Card>
      {title ? (
        <AppText variant="label" tone="muted" style={{ marginBottom: spacing.sm }}>
          {title}
        </AppText>
      ) : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.lg }}>
        <Ring progress={summary.utilization} size={96} thickness={10} color={tone}>
          <AppText variant="subheading">{formatPercent(summary.utilization)}</AppText>
          <AppText variant="caption" tone="muted">
            used
          </AppText>
        </Ring>
        <View style={{ flex: 1, gap: 6 }}>
          <Line label="Spending limit" value={formatMoney(summary.limit, currency)} />
          <Line label="Actually spent" value={formatMoney(summary.spent, currency)} tone={summary.overspent ? 'danger' : 'default'} />
          <Line label={summary.remaining < 0 ? 'Over limit' : 'Remaining'} value={formatMoney(Math.abs(summary.remaining), currency)} tone={summary.remaining < 0 ? 'danger' : 'success'} bold />
        </View>
      </View>
    </Card>
  );
}

function Line({ label, value, tone = 'default', bold }: { label: string; value: string; tone?: 'default' | 'danger' | 'success'; bold?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
      <AppText variant="caption" tone="muted">
        {label}
      </AppText>
      <AppText variant={bold ? 'subheading' : 'label'} tone={tone} numberOfLines={1}>
        {value}
      </AppText>
    </View>
  );
}

export function PlanStrip({ summary, income, currency }: { summary: BudgetSummary; income: number; currency: string }) {
  const { colors, spacing, radius } = useTheme();
  const items = [
    { label: 'Income', value: income, color: colors.success },
    { label: 'Allocated', value: summary.allocated, color: colors.primary },
    { label: 'Unallocated', value: summary.unallocated, color: summary.unallocated < 0 ? colors.danger : colors.textMuted },
    { label: 'Planned savings', value: summary.plannedSavings, color: summary.plannedSavings < 0 ? colors.danger : colors.success },
  ];
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
      {items.map((i) => (
        <View key={i.label} style={{ flexGrow: 1, flexBasis: '45%', backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.md, borderWidth: 1, borderColor: colors.border }}>
          <AppText variant="caption" tone="muted">
            {i.label}
          </AppText>
          <AppText variant="subheading" color={i.color} numberOfLines={1} adjustsFontSizeToFit>
            {formatMoney(i.value, currency)}
          </AppText>
        </View>
      ))}
    </View>
  );
}
