import React, { useState } from 'react';
import { ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { futureValue, monthlyForGoal, monthsToGoal } from '@finzen/core';
import { AppText, Card, Field, MoneyField, ScreenHeader } from '../src/components/ui';
import { useTheme } from '../src/theme/ThemeProvider';
import { formatCOP, parseDigits } from '../src/utils/format';

const num = (s: string) => Math.max(0, Number.parseFloat(s.replace(',', '.')) || 0);

export default function CalcScreen() {
  const { colors } = useTheme();
  const [initial, setInitial] = useState('');
  const [monthly, setMonthly] = useState('');
  const [target, setTarget] = useState('');
  const [months, setMonths] = useState('12');
  const [rate, setRate] = useState('0');

  const i0 = parseDigits(initial);
  const pmt = parseDigits(monthly);
  const goal = parseDigits(target);
  const n = Math.max(1, Math.round(num(months)) || 1);
  const ea = num(rate) / 100;

  const fv = futureValue(i0, pmt, ea, n);
  const plain = i0 + pmt * n;
  const wait = goal > 0 ? monthsToGoal(goal, i0, pmt, ea) : null;
  const need = goal > 0 ? monthlyForGoal(goal, i0, n, ea) : 0;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }} keyboardShouldPersistTaps="handled">
        <ScreenHeader title="Calculadora de ahorro" />
        <AppText color={colors.textSecondary}>
          Prueba escenarios: cuánto tendrás, cuánto tardas en llegar a una meta y cuánto debes ahorrar al mes. El rendimiento es una tasa efectiva anual (EA); pon 0 si guardas en efectivo.
        </AppText>
        <Card>
          <MoneyField label="Lo que ya tienes (COP)" value={initial} onChange={setInitial} />
          <MoneyField label="Ahorro mensual (COP)" value={monthly} onChange={setMonthly} />
          <MoneyField label="Meta (COP, opcional)" value={target} onChange={setTarget} />
          <Field label="Plazo en meses" value={months} onChangeText={setMonths} keyboardType="numeric" />
          <Field label="Rendimiento EA % (ej. 10)" value={rate} onChangeText={setRate} keyboardType="numeric" />
        </Card>
        <Card style={{ gap: 4 }}>
          <AppText variant="subtitle">En {n} meses tendrás</AppText>
          <AppText variant="big" color={colors.primary}>{formatCOP(fv)}</AppText>
          {ea > 0 && <AppText variant="caption" color={colors.textSecondary}>Sin rendimiento serían {formatCOP(plain)}; ganas {formatCOP(fv - plain)} de intereses.</AppText>}
        </Card>
        {goal > 0 && (
          <>
            <Card style={{ gap: 4 }}>
              <AppText variant="subtitle">Con ese ahorro llegas a tu meta en</AppText>
              <AppText variant="big">{wait == null ? 'No llegas' : wait === 0 ? 'Ya la tienes' : `${wait} ${wait === 1 ? 'mes' : 'meses'}`}</AppText>
              {wait != null && wait > 12 && <AppText variant="caption" color={colors.textSecondary}>Eso son unos {(wait / 12).toFixed(1)} años.</AppText>}
              {wait == null && <AppText variant="caption" color={colors.textSecondary}>Sube el ahorro mensual o el rendimiento.</AppText>}
            </Card>
            <Card style={{ gap: 4 }}>
              <AppText variant="subtitle">Para llegar en {n} meses, ahorra al mes</AppText>
              <AppText variant="big" color={colors.primary}>{formatCOP(need)}</AppText>
            </Card>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}