import { useSQLiteContext } from 'expo-sqlite';
import React from 'react';
import { View } from 'react-native';

import { AppText, Button, Card, Screen, SectionHeader, SelectField, ThemeModePicker } from '@/components/ui';
import { AboutSection } from '@/components/AboutSection';
import { APP_CONFIG } from '@/constants/app';
import { deleteAllData, rescaleAmounts } from '@/db/repositories';
import { useCurrency } from '@/hooks/useSettings';
import { confirmDestructive, notify } from '@/lib/confirm';
import { CURRENCIES, getCurrency } from '@/lib/money';
import { loadSampleBudget } from '@/services/sampleData';

export default function Settings() {
  const db = useSQLiteContext();
  const { code, currency, setCode } = useCurrency();

  const changeCurrency = async (next: string) => {
    if (next === code) return;
    const shift = getCurrency(next).decimals - currency.decimals;
    if (shift !== 0) {
      const ok = await confirmDestructive(
        'Change display currency?',
        `Amounts keep their face value and no exchange rate is applied. ${next} uses ${getCurrency(next).decimals} decimal places, so stored values are adjusted to match.`,
        'Change',
      );
      if (!ok) return;
      await rescaleAmounts(db, shift);
    }
    setCode(next);
  };

  return (
    <Screen>
      <SectionHeader title="Preferences" />
      <Card>
        <View style={{ gap: 16 }}>
          <SelectField
            label="Display currency"
            value={code}
            searchable
            onChange={(v) => void changeCurrency(v)}
            options={CURRENCIES.map((c) => ({ value: c.code, label: `${c.code} · ${c.name}`, description: c.symbol }))}
          />
          <AppText variant="caption" tone="muted">
            Currency is a display label only. Exchange rates are never fetched.
          </AppText>
          <ThemeModePicker />
        </View>
      </Card>
      <SectionHeader title="Data" />
      <Card>
        <View style={{ gap: 10 }}>
          <Button
            title="Load sample budget"
            variant="secondary"
            icon="sparkles-outline"
            onPress={async () => {
              try {
                const created = await loadSampleBudget(db);
                notify(created ? 'Sample budgets added' : 'Nothing added', created ? 'Budgets for last month and this month were created.' : 'Budgets already exist for those months.');
              } catch (e) {
                notify('Could not add sample data', e instanceof Error ? e.message : String(e));
              }
            }}
          />
          <Button
            title="Delete all data"
            variant="danger"
            icon="trash-outline"
            onPress={async () => {
              if (await confirmDestructive('Delete all data?', 'Every budget, category and expense will be permanently removed from this device.', 'Delete everything')) {
                await deleteAllData(db);
                notify('All data deleted');
              }
            }}
          />
        </View>
      </Card>
      <AppText variant="caption" tone="subtle" align="center">
        {APP_CONFIG.name} works offline. All calculations happen on this device.
      </AppText>
      <AboutSection />
    </Screen>
  );
}
