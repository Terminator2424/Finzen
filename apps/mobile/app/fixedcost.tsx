import React from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText, Card, ScreenHeader } from '../src/components/ui';
import { useFocusData } from '../src/hooks/useFocusData';
import { getAnnualFixed } from '../src/services/habits';
import { useTheme } from '../src/theme/ThemeProvider';
import { formatCOP } from '../src/utils/format';

export default function FixedCostScreen() {
  const { colors } = useTheme();
  const [r] = useFocusData(getAnnualFixed, null as Awaited<ReturnType<typeof getAnnualFixed>> | null);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }}>
        <ScreenHeader title="Costo anual de tus gastos fijos" />
        {r && r.items.length === 0 && <Card><AppText color={colors.textSecondary}>No tienes gastos fijos registrados.</AppText></Card>}
        {r && r.items.length > 0 && (
          <>
            <Card style={{ gap: 4 }}>
              <AppText variant="subtitle">Al año se van</AppText>
              <AppText variant="big" color={colors.danger}>{formatCOP(r.annual)}</AppText>
              <AppText variant="caption" color={colors.textSecondary}>
                {formatCOP(r.monthly)} al mes{r.share == null ? '' : ` · ${Math.round(r.share * 100)} % de tus ingresos`}.
              </AppText>
            </Card>
            {r.items.map((i) => (
              <Card key={i.name} style={{ gap: 2 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <AppText>{i.name}</AppText>
                  <AppText color={colors.danger}>{formatCOP(i.annual)} / año</AppText>
                </View>
                <AppText variant="caption" color={colors.textSecondary}>{formatCOP(i.monthly)} al mes{i.share == null ? '' : ` · ${Math.round(i.share * 100)} % de tus ingresos`}</AppText>
              </Card>
            ))}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}