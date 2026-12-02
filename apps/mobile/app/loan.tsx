import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { eaToMonthly, loanSchedule } from '@finzen/core';
import { AppText, Card, Field, MoneyField, ScreenHeader } from '../src/components/ui';
import { useTheme } from '../src/theme/ThemeProvider';
import { formatCOP, parseDigits } from '../src/utils/format';

const num = (s: string) => Math.max(0, Number.parseFloat(s.replace(',', '.')) || 0);

export default function LoanScreen() {
  const { colors } = useTheme();
  const [amount, setAmount] = useState('');
  const [months, setMonths] = useState('24');
  const [rate, setRate] = useState('');
  const [extra, setExtra] = useState('');
  const principal = parseDigits(amount);
  const n = Math.max(1, Math.round(num(months)) || 1);
  const monthly = eaToMonthly(num(rate) / 100);
  const base = principal > 0 ? loanSchedule(principal, monthly, n) : null;
  const fast = principal > 0 && parseDigits(extra) > 0 ? loanSchedule(principal, monthly, n, parseDigits(extra)) : null;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }} keyboardShouldPersistTaps="handled">
        <ScreenHeader title="Simulador de crédito" />
        <AppText color={colors.textSecondary}>Cuota fija mensual. La tasa es la efectiva anual (EA) que te informa el banco.</AppText>
        <Card>
          <MoneyField label="Valor del crédito (COP)" value={amount} onChange={setAmount} />
          <Field label="Plazo en meses" value={months} onChangeText={setMonths} keyboardType="numeric" />
          <Field label="Tasa efectiva anual % (ej. 28)" value={rate} onChangeText={setRate} keyboardType="numeric" />
          <MoneyField label="Abono extra mensual (opcional)" value={extra} onChange={setExtra} />
        </Card>
        {base && (
          <Card style={{ gap: 4 }}>
            <AppText variant="subtitle">Cuota mensual</AppText>
            <AppText variant="big" color={colors.primary}>{formatCOP(base.payment)}</AppText>
            <AppText variant="caption" color={colors.textSecondary}>Pagarías {formatCOP(base.totalPaid)} en total: {formatCOP(base.totalInterest)} de intereses.</AppText>
          </Card>
        )}
        {base && fast && (
          <Card style={{ gap: 4 }}>
            <AppText variant="subtitle">Con el abono extra</AppText>
            <AppText>Terminas en {fast.months} meses (en vez de {base.months}).</AppText>
            <AppText color={colors.success}>Ahorras {formatCOP(base.totalInterest - fast.totalInterest)} en intereses.</AppText>
          </Card>
        )}
        {base && (
          <Card style={{ gap: 4 }}>
            <AppText variant="subtitle">Primeros meses</AppText>
            {base.rows.slice(0, 6).map((r) => (
              <View key={r.month} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <AppText variant="caption">Mes {r.month}: interés {formatCOP(r.interest)} · capital {formatCOP(r.principal)}</AppText>
                <AppText variant="caption" color={colors.textSecondary}>{formatCOP(r.balance)}</AppText>
              </View>
            ))}
          </Card>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}