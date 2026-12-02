import React from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText, Card, ScreenHeader } from '../src/components/ui';
import { useFocusData } from '../src/hooks/useFocusData';
import { getMonthForecast, type MonthForecast } from '../src/services/forecast';
import { useTheme } from '../src/theme/ThemeProvider';
import { formatCOP } from '../src/utils/format';

const LABEL = { over: 'Te pasaste', will_exceed: 'Te vas a pasar', ok: 'Vas bien', no_budget: 'Sin presupuesto' } as const;

export default function ForecastScreen() {
  const { colors } = useTheme();
  const [f] = useFocusData(getMonthForecast, null as MonthForecast | null);
  const tone = (s: keyof typeof LABEL) => (s === 'over' ? colors.danger : s === 'will_exceed' ? colors.warning : colors.textSecondary);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }}>
        <ScreenHeader title="Cómo va el mes" />
        {f && (
          <>
            <Card style={{ gap: 4 }}>
              <AppText variant="subtitle">Gastado hasta hoy (día {f.day} de {f.daysInMonth})</AppText>
              <AppText variant="big">{formatCOP(f.expense)}</AppText>
              <AppText variant="subtitle">Proyección a fin de mes</AppText>
              <AppText variant="big" color={colors.primary}>{formatCOP(f.projectedExpense)}</AppText>
              <AppText variant="caption" color={colors.textSecondary}>Al ritmo actual de gasto diario. Es una estimación, no incluye pagos fijos que aún no se cobran.</AppText>
            </Card>
            <Card style={{ gap: 4 }}>
              <AppText variant="subtitle">Tasa de ahorro</AppText>
              {f.savingsRate == null ? (
                <AppText color={colors.textSecondary}>Aún no registras ingresos este mes.</AppText>
              ) : (
                <AppText variant="big" color={f.savingsRate < 0 ? colors.danger : colors.success}>{Math.round(f.savingsRate * 100)} %</AppText>
              )}
              <AppText variant="caption" color={colors.textSecondary}>Ingresos {formatCOP(f.income)} · gastos {formatCOP(f.expense)}</AppText>
            </Card>
            <AppText variant="subtitle">Presupuestos</AppText>
            {f.lines.length === 0 && <Card><AppText color={colors.textSecondary}>No tienes presupuestos. Créalos en "Presupuestos mensuales".</AppText></Card>}
            {f.lines.map((l) => (
              <Card key={l.name} style={{ gap: 4 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <AppText>{l.name}</AppText>
                  <AppText variant="caption" color={tone(l.pace.status)}>{LABEL[l.pace.status]}</AppText>
                </View>
                <AppText variant="caption" color={colors.textSecondary}>
                  {formatCOP(l.spent)} de {formatCOP(l.budget)} · proyectado {formatCOP(l.pace.projected)}
                </AppText>
              </Card>
            ))}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}