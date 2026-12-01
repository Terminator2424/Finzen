import React from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { monthKey } from '@finzen/core';
import { AppText, Card, ScreenHeader } from '../src/components/ui';
import { useFocusData } from '../src/hooks/useFocusData';
import { compareMonths, pctChange, unusualExpenses, type MonthComparison, type UnusualExpense } from '../src/services/insights';
import { useTheme } from '../src/theme/ThemeProvider';
import { formatCOP } from '../src/utils/format';

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const label = (m: string) => `${MONTHS[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}`;
const EMPTY: MonthComparison = {
  month: '', previousMonth: '', current: { income: 0, expense: 0, debtPayments: 0 }, previous: { income: 0, expense: 0, debtPayments: 0 }, categories: [],
};

export default function Compare() {
  const { colors } = useTheme();
  const [cmp] = useFocusData<MonthComparison>(() => compareMonths(monthKey()), EMPTY);
  const [odd] = useFocusData<UnusualExpense[]>(() => unusualExpenses(), []);

  const pct = (cur: number, prev: number, goodWhenDown: boolean) => {
    const p = pctChange(cur, prev);
    if (p === null) return { text: 'sin mes anterior para comparar', color: colors.textSecondary };
    const up = p > 0;
    const good = goodWhenDown ? !up : up;
    return { text: `${up ? '+' : ''}${p} % frente a ${label(cmp.previousMonth)}`, color: p === 0 ? colors.textSecondary : good ? colors.success : colors.danger };
  };
  const exp = pct(cmp.current.expense, cmp.previous.expense, true);
  const inc = pct(cmp.current.income, cmp.previous.income, false);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }}>
        <ScreenHeader title="Este mes vs el anterior" />
        {cmp.month ? <AppText color={colors.textSecondary} style={{ textTransform: 'capitalize' }}>{label(cmp.month)}</AppText> : null}

        <Card>
          <AppText variant="caption" color={colors.textSecondary}>Gastos</AppText>
          <AppText variant="subtitle" color={colors.danger}>{formatCOP(cmp.current.expense)}</AppText>
          <AppText variant="caption" color={exp.color}>{exp.text}</AppText>
        </Card>
        <Card>
          <AppText variant="caption" color={colors.textSecondary}>Ingresos</AppText>
          <AppText variant="subtitle" color={colors.success}>{formatCOP(cmp.current.income)}</AppText>
          <AppText variant="caption" color={inc.color}>{inc.text}</AppText>
        </Card>

        <Card>
          <AppText variant="subtitle">Por categoría</AppText>
          {cmp.categories.length === 0 && <AppText color={colors.textSecondary}>Aún no hay gastos para comparar.</AppText>}
          {cmp.categories.slice(0, 8).map((c) => (
            <View key={c.categoryId} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
              <View style={{ flexShrink: 1 }}>
                <AppText>{c.name}</AppText>
                <AppText variant="caption" color={colors.textSecondary}>{formatCOP(c.current)} · antes {formatCOP(c.previous)}</AppText>
              </View>
              <AppText color={c.delta > 0 ? colors.danger : c.delta < 0 ? colors.success : colors.textSecondary}>
                {c.delta > 0 ? '+' : c.delta < 0 ? '-' : ''}{formatCOP(Math.abs(c.delta))}
              </AppText>
            </View>
          ))}
        </Card>

        <Card>
          <AppText variant="subtitle">Gastos inusuales (últimos 7 días)</AppText>
          {odd.length === 0 && <AppText color={colors.textSecondary}>Nada fuera de lo normal.</AppText>}
          {odd.map((o) => (
            <View key={o.id} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
              <View style={{ flexShrink: 1 }}>
                <AppText>{o.merchant ?? 'Sin descripción'}</AppText>
                <AppText variant="caption" color={colors.textSecondary}>Tu gasto promedio es {formatCOP(o.average)}</AppText>
              </View>
              <AppText color={colors.danger}>-{formatCOP(o.amount)}</AppText>
            </View>
          ))}
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}