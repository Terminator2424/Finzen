import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText, Button, Card, ScreenHeader } from '../src/components/ui';
import { useFocusData } from '../src/hooks/useFocusData';
import { useTheme } from '../src/theme/ThemeProvider';
import { formatCOP } from '../src/utils/format';

import { getCashflow } from '../src/services/planning';

const loadBoth = async () => ({ d30: await getCashflow(30), d60: await getCashflow(60) });

export default function CashflowScreen() {
  const { colors } = useTheme();
  const [days, setDays] = useState<30 | 60>(30);
  const [both] = useFocusData(loadBoth, null as Awaited<ReturnType<typeof loadBoth>> | null);
  const cf = both ? (days === 30 ? both.d30 : both.d60) : null;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }}>
        <ScreenHeader title="Flujo de caja" />
        <AppText color={colors.textSecondary}>
          Proyección con el saldo de tus cuentas, tus gastos fijos, las cuotas pendientes y tus ingresos fijos (Planear → Ingresos fijos). No incluye gastos variables.
        </AppText>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}><Button label={days === 30 ? '● 30 días' : '30 días'} onPress={() => setDays(30)} /></View>
          <View style={{ flex: 1 }}><Button label={days === 60 ? '● 60 días' : '60 días'} onPress={() => setDays(60)} /></View>
        </View>
        {cf && (
          <>
            <Card>
              <AppText variant="subtitle">Saldo hoy</AppText>
              <AppText variant="big">{formatCOP(cf.start)}</AppText>
              <AppText variant="subtitle">Saldo en {days} días</AppText>
              <AppText variant="big" color={cf.end < 0 ? colors.danger : colors.primary}>{formatCOP(cf.end)}</AppText>
              <AppText variant="caption" color={colors.textSecondary}>Punto más bajo: {formatCOP(cf.lowest.balance)} el {cf.lowest.date}</AppText>
            </Card>
            {cf.firstShortfall && (
              <Card><AppText color={colors.danger}>⚠ El {cf.firstShortfall} tu saldo proyectado queda en negativo. Mueve plata o ajusta un pago antes.</AppText></Card>
            )}
            <Card style={{ gap: 6 }}>
              <AppText variant="subtitle">Pagos programados</AppText>
              {cf.events.length === 0 && <AppText color={colors.textSecondary}>No hay pagos en este período.</AppText>}
              {cf.events.map((e, i) => (
                <View key={`${e.date}-${i}`} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <AppText variant="caption">{e.date} · {e.label}</AppText>
                  <AppText variant="caption" color={e.amount < 0 ? colors.danger : colors.success}>{formatCOP(e.amount)}</AppText>
                </View>
              ))}
            </Card>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}