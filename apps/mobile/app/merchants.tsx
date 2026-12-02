import React from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText, Card, ScreenHeader } from '../src/components/ui';
import { useFocusData } from '../src/hooks/useFocusData';
import { useTheme } from '../src/theme/ThemeProvider';
import { formatCOP } from '../src/utils/format';

import { getTopMerchants } from '../src/services/analytics';

export default function MerchantsScreen() {
  const { colors } = useTheme();
  const [rows] = useFocusData(getTopMerchants, [] as Awaited<ReturnType<typeof getTopMerchants>>);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }}>
        <ScreenHeader title="Dónde más gastas" />
        <AppText color={colors.textSecondary}>Los 15 comercios donde más has gastado en los últimos 90 días.</AppText>
        {rows.length === 0 && <Card><AppText color={colors.textSecondary}>Aún no hay gastos con comercio en los últimos 90 días.</AppText></Card>}
        {rows.map((r, i) => (
          <Card key={r.merchant} style={{ gap: 4 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <AppText>{i + 1}. {r.merchant}</AppText>
              <AppText color={colors.danger}>{formatCOP(r.total)}</AppText>
            </View>
            <AppText variant="caption" color={colors.textSecondary}>{r.count} {r.count === 1 ? 'compra' : 'compras'} · {Math.round(r.share * 100)} % de tus gastos</AppText>
          </Card>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}