import React from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText, Card, ScreenHeader } from '../src/components/ui';
import { useFocusData } from '../src/hooks/useFocusData';
import { useTheme } from '../src/theme/ThemeProvider';
import { formatCOP } from '../src/utils/format';

import { getWeekdayPattern } from '../src/services/analytics';

export default function WeekdayScreen() {
  const { colors } = useTheme();
  const [p] = useFocusData(getWeekdayPattern, null as Awaited<ReturnType<typeof getWeekdayPattern>> | null);
  const max = p ? Math.max(1, ...p.days.map((d) => d.total)) : 1;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }}>
        <ScreenHeader title="Qué días gastas más" />
        <AppText color={colors.textSecondary}>Tus gastos de los últimos 90 días agrupados por día de la semana.</AppText>
        {p && p.total === 0 && <Card><AppText color={colors.textSecondary}>Aún no hay gastos en los últimos 90 días.</AppText></Card>}
        {p && p.priciest && (
          <Card style={{ gap: 4 }}>
            <AppText variant="subtitle">Tu día más caro</AppText>
            <AppText variant="big" color={colors.primary}>{p.priciest.name}</AppText>
            <AppText variant="caption" color={colors.textSecondary}>{Math.round(p.priciest.share * 100)} % de tus gastos · {formatCOP(p.priciest.total)}</AppText>
          </Card>
        )}
        {p && p.total > 0 && (
          <Card style={{ gap: 8 }}>
            {p.days.map((d) => (
              <View key={d.day} style={{ gap: 2 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <AppText variant="caption">{d.name}</AppText>
                  <AppText variant="caption" color={colors.textSecondary}>{formatCOP(d.total)} · {d.count} mov.</AppText>
                </View>
                <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.border, overflow: 'hidden' }}>
                  <View style={{ width: `${Math.round((d.total / max) * 100)}%`, height: 8, backgroundColor: colors.primary }} />
                </View>
              </View>
            ))}
          </Card>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}