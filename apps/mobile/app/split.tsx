import React, { useState } from 'react';
import { ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { splitBill } from '@finzen/core';
import { AppText, Card, Field, MoneyField, ScreenHeader } from '../src/components/ui';
import { useTheme } from '../src/theme/ThemeProvider';
import { formatCOP, parseDigits } from '../src/utils/format';

export default function SplitScreen() {
  const { colors } = useTheme();
  const [amount, setAmount] = useState('');
  const [people, setPeople] = useState('2');
  const [tip, setTip] = useState('10');
  const total = parseDigits(amount);
  const n = Math.max(1, Number.parseInt(people, 10) || 1);
  const r = splitBill(total, n, Number.parseFloat(tip.replace(',', '.')) || 0);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }} keyboardShouldPersistTaps="handled">
        <ScreenHeader title="Dividir una cuenta" />
        <Card>
          <MoneyField label="Total de la cuenta (COP)" value={amount} onChange={setAmount} />
          <Field label="¿Entre cuántas personas?" value={people} onChangeText={setPeople} keyboardType="numeric" />
          <Field label="Propina % (0 si no hay)" value={tip} onChangeText={setTip} keyboardType="numeric" />
        </Card>
        {total > 0 && (
          <Card style={{ gap: 4 }}>
            <AppText variant="subtitle">Cada uno paga</AppText>
            <AppText variant="big" color={colors.primary}>{formatCOP(r.perPerson)}</AppText>
            <AppText variant="caption" color={colors.textSecondary}>
              Total con propina {formatCOP(r.total)} (propina {formatCOP(r.tip)}). Redondeado a $100: sobran {formatCOP(r.extra)}.
            </AppText>
          </Card>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}