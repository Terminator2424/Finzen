import React from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText, Card, ScreenHeader } from '../src/components/ui';
import { useFocusData } from '../src/hooks/useFocusData';
import { useTheme } from '../src/theme/ThemeProvider';
import { formatCOP } from '../src/utils/format';

import { groupEventsByWeek, todayString } from '@finzen/core';
import { getCashflow } from '../src/services/planning';

async function load() {
  const today = todayString();
  const cf = await getCashflow(60, today);
  return groupEventsByWeek(cf.events, today);
}

export default function AgendaScreen() {
  const { colors } = useTheme();
  const [weeks] = useFocusData(load, null as Awaited<ReturnType<typeof load>> | null);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }}>
        <ScreenHeader title="Agenda de pagos" />
        <AppText color={colors.textSecondary}>Tus gastos fijos, cuotas e ingresos fijos de los próximos 60 días, semana por semana.</AppText>
        {weeks && weeks.length === 0 && <Card><AppText color={colors.textSecondary}>No tienes pagos programados en los próximos 60 días.</AppText></Card>}
        {weeks?.map((w) => (
          <Card key={w.index} style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <AppText variant="subtitle">{w.from} → {w.to}</AppText>
              <AppText color={w.total < 0 ? colors.danger : colors.success}>{formatCOP(w.total)}</AppText>
            </View>
            {w.events.map((e, i) => (
              <View key={`${e.date}-${i}`} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <AppText variant="caption">{e.date.slice(5)} · {e.label}</AppText>
                <AppText variant="caption" color={e.amount < 0 ? colors.danger : colors.success}>{formatCOP(e.amount)}</AppText>
              </View>
            ))}
          </Card>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}