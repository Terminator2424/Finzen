import React from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText, Card, ScreenHeader } from '../src/components/ui';
import { useFocusData } from '../src/hooks/useFocusData';
import { useTheme } from '../src/theme/ThemeProvider';
import { formatCOP } from '../src/utils/format';

import { getYear } from '../src/services/analytics';

export default function YearScreen() {
  const { colors } = useTheme();
  const [y] = useFocusData(getYear, null as Awaited<ReturnType<typeof getYear>> | null);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }}>
        <ScreenHeader title={y ? `Resumen de ${y.year}` : 'Resumen del año'} />
        {y && y.months.length === 0 && <Card><AppText color={colors.textSecondary}>Aún no hay movimientos este año.</AppText></Card>}
        {y && y.months.length > 0 && (
          <>
            <Card style={{ gap: 4 }}>
              <AppText>Ingresos {formatCOP(y.income)}</AppText>
              <AppText>Gastos {formatCOP(y.expense)}</AppText>
              <AppText variant="big" color={y.saved >= 0 ? colors.success : colors.danger}>{formatCOP(y.saved)}</AppText>
              <AppText variant="caption" color={colors.textSecondary}>{y.saved >= 0 ? 'Ahorrado en el año' : 'Gastado de más en el año'} · gasto promedio {formatCOP(y.avgExpense)} al mes</AppText>
            </Card>
            {y.best && y.worst && (
              <Card style={{ gap: 4 }}>
                <AppText>Mejor mes: {y.best.month} ({formatCOP(y.best.saved)})</AppText>
                <AppText>Peor mes: {y.worst.month} ({formatCOP(y.worst.saved)})</AppText>
              </Card>
            )}
            <Card style={{ gap: 8 }}>
              <AppText variant="subtitle">Gasto por mes</AppText>
              {y.months.map((m) => (
                <View key={m.month} style={{ gap: 2 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <AppText variant="caption">{m.month}</AppText>
                    <AppText variant="caption" color={colors.textSecondary}>{formatCOP(m.expense)}</AppText>
                  </View>
                  <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.border, overflow: 'hidden' }}>
                    <View style={{ width: `${Math.round((m.expense / Math.max(1, y.maxExpense)) * 100)}%`, height: 8, backgroundColor: m.saved >= 0 ? colors.primary : colors.danger }} />
                  </View>
                </View>
              ))}
            </Card>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}