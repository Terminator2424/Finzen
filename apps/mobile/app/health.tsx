import React from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { HEALTH_TIPS } from '@finzen/core';
import { AppText, Card, ScreenHeader } from '../src/components/ui';
import { useFocusData } from '../src/hooks/useFocusData';
import { getHealth, type HealthView } from '../src/services/health';
import { useTheme } from '../src/theme/ThemeProvider';
import { formatCOP } from '../src/utils/format';

const LEVEL = { sin_datos: 'Sin datos', critica: 'Crítica', mejorable: 'Mejorable', buena: 'Buena', excelente: 'Excelente' } as const;

export default function HealthScreen() {
  const { colors } = useTheme();
  const [h] = useFocusData(getHealth, null as HealthView | null);
  const tone = (s: number | null) => (s == null ? colors.textSecondary : s >= 70 ? colors.success : s >= 40 ? colors.warning : colors.danger);

  const row = (label: string, value: string, score: number | null, hint: string) => (
    <Card key={label} style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <AppText>{label}</AppText>
        <AppText color={tone(score)}>{score == null ? '—' : `${score}/100`}</AppText>
      </View>
      <AppText variant="big">{value}</AppText>
      <AppText variant="caption" color={colors.textSecondary}>{hint}</AppText>
    </Card>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }}>
        <ScreenHeader title="Salud financiera" />
        {h && (
          <>
            <Card style={{ gap: 4 }}>
              <AppText variant="subtitle">Tu puntaje</AppText>
              <AppText variant="big" color={tone(h.score)}>{h.score == null ? 'Sin datos' : `${h.score} / 100`}</AppText>
              <AppText color={tone(h.score)}>{LEVEL[h.level]}</AppText>
              <AppText variant="caption" color={colors.textSecondary}>
                {h.monthsUsed > 0 ? `Calculado con el promedio de ${h.monthsUsed} ${h.monthsUsed === 1 ? 'mes' : 'meses'} con movimientos.` : 'Registra ingresos y gastos para calcularlo.'}
              </AppText>
            </Card>
            {row('Ahorro', h.savingsRate == null ? '—' : `${Math.round(h.savingsRate * 100)} %`, h.scores.savings, 'Parte de tus ingresos que no gastas. Meta: 20 % o más.')}
            {row('Fondo de emergencia', h.emergencyMonths == null ? '—' : `${h.emergencyMonths.toFixed(1)} meses`, h.scores.emergency, `Tienes ${formatCOP(h.liquid)} en cuentas. Meta: 6 meses de gastos.`)}
            {row('Peso de las deudas', h.debtToIncome == null ? '—' : `${Math.round(h.debtToIncome * 100)} %`, h.scores.debt, `Cuotas de ${formatCOP(h.monthlyDebtPayments)} al mes sobre tus ingresos. Meta: menos del 15 %.`)}
            {h.weakest && <Card><AppText color={colors.primary}>{HEALTH_TIPS[h.weakest]}</AppText></Card>}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}