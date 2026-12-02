import React from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText, Card, ScreenHeader } from '../src/components/ui';
import { useFocusData } from '../src/hooks/useFocusData';
import { useTheme } from '../src/theme/ThemeProvider';
import { formatCOP } from '../src/utils/format';

import { getRuleReport } from '../src/services/analytics';

const pct = (x: number | null) => (x == null ? '—' : `${Math.round(x * 100)} %`);

export default function RuleScreen() {
  const { colors } = useTheme();
  const [r] = useFocusData(getRuleReport, null as Awaited<ReturnType<typeof getRuleReport>> | null);
  const row = (label: string, goal: string, line: NonNullable<typeof r>['needs']) => (
    <Card key={label} style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <AppText>{label}</AppText>
        <AppText color={line.ok == null ? colors.textSecondary : line.ok ? colors.success : colors.danger}>{line.ok == null ? '—' : line.ok ? 'Bien' : 'Ajustar'}</AppText>
      </View>
      <AppText variant="big">{pct(line.pct)}</AppText>
      <AppText variant="caption" color={colors.textSecondary}>{formatCOP(line.amount)} · meta {goal}</AppText>
    </Card>
  );
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }}>
        <ScreenHeader title="Regla 50/30/20" />
        <AppText color={colors.textSecondary}>
          Idea clásica: máximo 50 % de tus ingresos en necesidades, máximo 30 % en gustos y al menos 20 % en ahorro. Clasifico tus categorías por su nombre; lo que no reconozco cuenta como gusto.
        </AppText>
        {r && r.income <= 0 && <Card><AppText color={colors.textSecondary}>Aún no registras ingresos este mes, así que no puedo calcular los porcentajes.</AppText></Card>}
        {r && (
          <>
            {row('Necesidades', 'hasta 50 %', r.needs)}
            {row('Gustos', 'hasta 30 %', r.wants)}
            {row('Ahorro', 'al menos 20 %', r.savings)}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}