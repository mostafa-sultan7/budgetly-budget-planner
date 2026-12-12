import React from 'react';
import { Pressable, View } from 'react-native';

import { AppText, Button, Card, IconButton, ProgressBar, SegmentedControl, Sheet, TextField } from '@/components/ui';
import defaults from '@/data/defaultCategories.json';
import { formatBp, type EditableLine } from '@/features/budget';
import { createId } from '@/lib/id';
import { formatMoney, type Currency } from '@/lib/money';
import { useTheme } from '@/theme/ThemeProvider';
import { SWATCHES } from '@/theme/tokens';
import type { AllocationMode } from '@/types/models';

interface Props {
  limit: number;
  currency: Currency;
  mode: AllocationMode;
  onModeChange: (m: AllocationMode) => void;
  lines: EditableLine[];
  onChange: (lines: EditableLine[]) => void;
  amounts: (number | null)[];
  lineErrors: (string | undefined)[];
  formError?: string;
}

export function newLine(name = '', color?: string, percent?: number): EditableLine {
  return {
    key: createId(),
    name,
    color: color ?? SWATCHES[Math.floor(Math.random() * SWATCHES.length)]!,
    amountText: '',
    percentText: percent !== undefined ? String(percent) : '',
  };
}

export function defaultLines(): EditableLine[] {
  return defaults.map((d) => newLine(d.name, d.color, d.percent));
}

export function AllocationEditor({ limit, currency, mode, onModeChange, lines, onChange, amounts, lineErrors, formError }: Props) {
  const { colors, spacing } = useTheme();
  const [colorFor, setColorFor] = React.useState<string | null>(null);
  const allocated = amounts.reduce<number>((a, b) => a + (b ?? 0), 0);
  const remaining = limit - allocated;
  const update = (key: string, patch: Partial<EditableLine>) => onChange(lines.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  return (
    <View style={{ gap: spacing.md }}>
      <SegmentedControl
        label="Allocate by"
        value={mode}
        onChange={onModeChange}
        options={[
          { value: 'fixed', label: 'Fixed amounts' },
          { value: 'percent', label: 'Percentages' },
        ]}
      />
      <Card tone="alt">
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
          <AppText variant="label">Allocated {formatMoney(allocated, currency.code)}</AppText>
          <AppText variant="label" tone={limit <= 0 ? 'muted' : remaining < 0 ? 'danger' : remaining === 0 ? 'success' : 'muted'}>
            {limit <= 0
              ? 'Set a spending limit first'
              : remaining < 0
                ? `${formatMoney(-remaining, currency.code)} over limit`
                : remaining === 0
                  ? 'Fully allocated'
                  : `${formatMoney(remaining, currency.code)} unallocated`}
          </AppText>
        </View>
        <ProgressBar value={limit > 0 ? allocated / limit : 0} color={remaining < 0 ? colors.danger : colors.primary} />
        {formError ? (
          <AppText variant="caption" tone="danger" style={{ marginTop: 8 }}>
            {formError}
          </AppText>
        ) : null}
      </Card>

      {lines.map((l, i) => {
        const amount = amounts[i];
        return (
          <Card key={l.key}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm }}>
              <Pressable
                onPress={() => setColorFor(l.key)}
                accessibilityRole="button"
                accessibilityLabel={`Change color for ${l.name || 'category'}`}
                style={{ width: 44, height: 50, alignItems: 'center', justifyContent: 'center' }}
              >
                <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: l.color }} />
              </Pressable>
              <View style={{ flex: 1, gap: spacing.sm }}>
                <TextField value={l.name} onChangeText={(name) => update(l.key, { name })} placeholder="Category name" maxLength={40} accessibilityLabel={`Category ${i + 1} name`} error={lineErrors[i]} />
                {mode === 'fixed' ? (
                  <TextField
                    value={l.amountText}
                    onChangeText={(amountText) => update(l.key, { amountText })}
                    keyboardType="decimal-pad"
                    prefix={currency.symbol}
                    placeholder="0"
                    accessibilityLabel={`${l.name || 'Category'} amount`}
                    suffix={amount !== null && limit > 0 ? formatBp(Math.round(((amount ?? 0) * 10000) / limit)) : undefined}
                  />
                ) : (
                  <TextField
                    value={l.percentText}
                    onChangeText={(percentText) => update(l.key, { percentText })}
                    keyboardType="decimal-pad"
                    suffix="%"
                    helper={amount === null ? 'Enter a percent between 0 and 100' : `= ${formatMoney(amount ?? 0, currency.code)}`}
                    placeholder="0"
                    accessibilityLabel={`${l.name || 'Category'} percent`}
                  />
                )}
              </View>
              <IconButton icon="trash-outline" accessibilityLabel={`Remove ${l.name || 'category'}`} onPress={() => onChange(lines.filter((x) => x.key !== l.key))} color={colors.danger} />
            </View>
          </Card>
        );
      })}

      <Button title="Add category" variant="secondary" icon="add" onPress={() => onChange([...lines, newLine()])} />
      {lines.length === 0 ? <Button title="Use suggested categories" variant="ghost" icon="sparkles-outline" onPress={() => onChange(defaultLines())} /> : null}

      <Sheet visible={!!colorFor} onClose={() => setColorFor(null)} title="Category color">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, padding: spacing.lg }}>
          {SWATCHES.map((c) => (
            <Pressable
              key={c}
              accessibilityRole="button"
              accessibilityLabel={`Color ${c}`}
              onPress={() => {
                if (colorFor) update(colorFor, { color: c });
                setColorFor(null);
              }}
              style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c }}
            />
          ))}
        </View>
      </Sheet>
    </View>
  );
}
