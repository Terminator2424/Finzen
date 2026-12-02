import React, { useState } from 'react';
import { ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { canAfford, type FinanceState } from '@finzen/core';
import { AppText, Card, Field, MoneyField, ScreenHeader } from '../src/components/ui';
import { useFocusData } from '../src/hooks/useFocusData';
import { getFinanceState } from '../src/services/affordability';
import { useTheme } from '../src/theme/ThemeProvider';
import { formatCOP, parseDigits } from '../src/utils/format';

const TITLE = { si: 'Sí, puedes', cuidado: 'Con cuidado', no: 'Mejor no por ahora' } as const;

export default function AffordScreen() {
  const { colors } = useTheme();
  const [state] = useFocusData(getFinanceState, null as FinanceState | null);
  const [price, setPrice] = useState('');
  const [n, setN] = useState('1');
  const [rate, setRate] = useState('');

  const p = parseDigits(price);
  const installments = Math.max(1, Number.parseInt(n, 10) || 1);
  const monthlyRate = Math.max(0, Number.parseFloat(rate.replace(',', '.')) || 0) / 100;
  const res = state && p > 0 ? canAfford({ price: p, installments, monthlyRate }, state) : null;
  const color = res ? (res.verdict === 'si' ? colors.success : res.verdict === 'cuidado' ? colors.warning : colors.danger) : colors.primary;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }} keyboardShouldPersistTaps="handled">
        <ScreenHeader title="¿Puedo comprarlo?" />
        <AppText color={colors.textSecondary}>
          Pon el precio y cómo lo pagarías. Lo comparo con tu saldo, tus pagos de los próximos 30 días y lo que te sobra al mes.
        </AppText>
        <Card>
          <MoneyField label="Precio (COP)" value={price} onChange={setPrice} />
          <Field label="Número de cuotas (1 = de contado)" value={n} onChangeText={setN} keyboardType="numeric" />
          {installments > 1 && <Field label="Interés mensual % (0 si no tiene)" value={rate} onChangeText={setRate} keyboardType="numeric" placeholder="Ej. 2" />}
        </Card>
        {res && (
          <>
            <Card style={{ gap: 4 }}>
              <AppText variant="big" color={color}>{TITLE[res.verdict]}</AppText>
              {installments > 1 && <AppText>Cuota: {formatCOP(res.plan.monthlyPayment)} al mes · total {formatCOP(res.plan.totalCost)}</AppText>}
            </Card>
            <Card style={{ gap: 6 }}>
              {res.reasons.map((r) => <AppText key={r} variant="caption">• {r}</AppText>)}
            </Card>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}