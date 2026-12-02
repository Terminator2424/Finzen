import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { addMonthKey, monthKey } from '@finzen/core';
import { AppText, Button, Card, ScreenHeader } from '../src/components/ui';
import { useFocusData } from '../src/hooks/useFocusData';
import { getMonthSummary } from '../src/services/monthSummary';
import { useTheme } from '../src/theme/ThemeProvider';
import { formatCOP } from '../src/utils/format';

const loadBoth = async () => {
  const m = monthKey();
  return { now: await getMonthSummary(m), last: await getMonthSummary(addMonthKey(m, -1)) };
};

export default function SummaryScreen() {
  const { colors } = useTheme();
  const [data] = useFocusData(loadBoth, null as Awaited<ReturnType<typeof loadBoth>> | null);
  const [showLast, setShowLast] = useState(false);
  const s = data ? (showLast ? data.last : data.now) : null;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }}>
        <ScreenHeader title="Resumen del mes" />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}><Button label={showLast ? 'Este mes' : '● Este mes'} onPress={() => setShowLast(false)} /></View>
          <View style={{ flex: 1 }}><Button label={showLast ? '● Mes pasado' : 'Mes pasado'} onPress={() => setShowLast(true)} /></View>
        </View>
        {s && (
          <>
            <Card style={{ gap: 4 }}>
              <AppText variant="subtitle">{s.month}</AppText>
              <AppText>Ingresos {formatCOP(s.income)}</AppText>
              <AppText>Gastos {formatCOP(s.expense)}</AppText>
              <AppText variant="big" color={s.saved >= 0 ? colors.success : colors.danger}>{formatCOP(s.saved)}</AppText>
              <AppText variant="caption" color={colors.textSecondary}>{s.saved >= 0 ? 'Te quedó' : 'Te faltó'}</AppText>
            </Card>
            <Card style={{ gap: 6 }}>
              {s.highlights.map((h) => <AppText key={h}>• {h}</AppText>)}
            </Card>
            {s.topCategories.length > 0 && (
              <Card style={{ gap: 6 }}>
                <AppText variant="subtitle">Donde más gastaste</AppText>
                {s.topCategories.map((c) => (
                  <View key={c.name} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <AppText variant="caption">{c.name} · {Math.round(c.share * 100)} %</AppText>
                    <AppText variant="caption">{formatCOP(c.total)}</AppText>
                  </View>
                ))}
              </Card>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}