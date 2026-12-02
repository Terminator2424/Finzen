import React from 'react';
import { ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText, Card, ScreenHeader } from '../src/components/ui';
import { useFocusData } from '../src/hooks/useFocusData';
import { useTheme } from '../src/theme/ThemeProvider';
import { formatCOP } from '../src/utils/format';

import { getDailyNow } from '../src/services/analytics';

const LABEL = { ok: 'Vas bien', tight: 'Te queda poco hoy', over: 'Hoy ya te pasaste' } as const;

export default function DailyScreen() {
  const { colors } = useTheme();
  const [v] = useFocusData(getDailyNow, undefined as Awaited<ReturnType<typeof getDailyNow>> | undefined);
  const tone = (s: 'ok' | 'tight' | 'over') => (s === 'ok' ? colors.success : s === 'tight' ? colors.warning : colors.danger);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }}>
        <ScreenHeader title="¿Cuánto puedo gastar hoy?" />
        {v === null && <Card><AppText color={colors.textSecondary}>Necesitas al menos un presupuesto. Créalos en "Presupuestos mensuales" o aplica los sugeridos.</AppText></Card>}
        {v && (
          <>
            <Card style={{ gap: 4 }}>
              <AppText variant="subtitle">Te quedan para hoy</AppText>
              <AppText variant="big" color={tone(v.allowance.status)}>{formatCOP(v.allowance.leftToday)}</AppText>
              <AppText color={tone(v.allowance.status)}>{LABEL[v.allowance.status]}</AppText>
              <AppText variant="caption" color={colors.textSecondary}>Tu cupo diario es {formatCOP(v.allowance.perDay)} y hoy llevas {formatCOP(v.spentToday)}.</AppText>
            </Card>
            <Card style={{ gap: 4 }}>
              <AppText variant="subtitle">Del mes</AppText>
              <AppText>Presupuestado {formatCOP(v.budgetTotal)} · gastado {formatCOP(v.spentMonth)}</AppText>
              <AppText variant="caption" color={colors.textSecondary}>Quedan {formatCOP(v.allowance.remaining)} para {v.allowance.daysLeft} {v.allowance.daysLeft === 1 ? 'día' : 'días'} (contando hoy).</AppText>
            </Card>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}