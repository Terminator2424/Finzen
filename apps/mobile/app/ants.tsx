import React from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText, Card, ScreenHeader } from '../src/components/ui';
import { useFocusData } from '../src/hooks/useFocusData';
import { getAntReport } from '../src/services/habits';
import { useTheme } from '../src/theme/ThemeProvider';
import { formatCOP } from '../src/utils/format';

export default function AntsScreen() {
  const { colors } = useTheme();
  const [r] = useFocusData(getAntReport, null as Awaited<ReturnType<typeof getAntReport>> | null);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }}>
        <ScreenHeader title="Gastos hormiga" />
        <AppText color={colors.textSecondary}>
          Compras pequeñas (hasta $20.000) que repites 4 o más veces en el mismo lugar, en los últimos 90 días. Solas parecen nada, juntas pesan.
        </AppText>
        {r && r.groups.length === 0 && <Card><AppText color={colors.textSecondary}>No encontré gastos hormiga. ¡Bien!</AppText></Card>}
        {r && r.groups.length > 0 && (
          <>
            <Card style={{ gap: 4 }}>
              <AppText variant="subtitle">Te cuestan al mes</AppText>
              <AppText variant="big" color={colors.danger}>{formatCOP(r.monthly)}</AppText>
              <AppText variant="caption" color={colors.textSecondary}>Al año serían {formatCOP(r.yearly)}. En 90 días: {formatCOP(r.total)} en {r.count} compras.</AppText>
            </Card>
            {r.groups.map((g) => (
              <Card key={g.merchant} style={{ gap: 2 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <AppText>{g.merchant}</AppText>
                  <AppText color={colors.danger}>{formatCOP(g.total)}</AppText>
                </View>
                <AppText variant="caption" color={colors.textSecondary}>{g.count} compras · promedio {formatCOP(g.average)}</AppText>
              </Card>
            ))}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}