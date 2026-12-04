import React, { useState } from 'react';
import { View } from 'react-native';
import { AppText, Card, Divider, ListRow, Screen, ScreenHeader, SectionHeader, Segmented } from '../src/components/ui';
import { EmptyBlock } from '../src/components/illustrations';
import { useFocusData } from '../src/hooks/useFocusData';
import { getCashflow } from '../src/services/planning';
import { useTheme } from '../src/theme/ThemeProvider';
import { space } from '../src/theme/tokens';
import { formatCOP } from '../src/utils/format';

const loadBoth = async () => ({ d30: await getCashflow(30), d60: await getCashflow(60) });

export default function CashflowScreen() {
  const { colors } = useTheme();
  const [days, setDays] = useState<30 | 60>(30);
  const [both] = useFocusData(loadBoth, null as Awaited<ReturnType<typeof loadBoth>> | null);
  const cf = both ? (days === 30 ? both.d30 : both.d60) : null;

  return (
    <Screen>
      <ScreenHeader title="Flujo de caja" />
      <AppText color={colors.textSecondary}>
        Proyección con el saldo de tus cuentas, tus gastos fijos, las cuotas pendientes y tus ingresos fijos. No incluye gastos variables.
      </AppText>
      <Segmented
        options={[{ id: '30', label: '30 días' }, { id: '60', label: '60 días' }]}
        value={String(days)}
        onChange={(id) => setDays(id === '30' ? 30 : 60)}
      />
      {cf ? (
        <>
          <Card variant="flat" style={{ flexDirection: 'row', gap: space.lg }}>
            <View style={{ flex: 1, gap: 2 }}>
              <AppText variant="caption" color={colors.textSecondary}>Saldo hoy</AppText>
              <AppText variant="subtitle" numberOfLines={1} adjustsFontSizeToFit>{formatCOP(cf.start)}</AppText>
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <AppText variant="caption" color={colors.textSecondary}>En {days} días</AppText>
              <AppText variant="subtitle" color={cf.end < 0 ? colors.dangerText : colors.primaryText} numberOfLines={1} adjustsFontSizeToFit>{formatCOP(cf.end)}</AppText>
            </View>
          </Card>
          <AppText variant="caption" color={colors.textSecondary}>Punto más bajo: {formatCOP(cf.lowest.balance)} el {cf.lowest.date}</AppText>
          {cf.firstShortfall ? (
            <Card style={{ borderColor: colors.danger }}>
              <ListRow icon="alert-circle-outline" tone="danger" title={`El ${cf.firstShortfall} tu saldo queda en negativo`} subtitle="Mueve plata o ajusta un pago antes." />
            </Card>
          ) : null}
          <SectionHeader title="Pagos programados" />
          <Card style={{ gap: 0, paddingVertical: space.xs }}>
            {cf.events.length === 0 ? <EmptyBlock art="check" title="Sin pagos en este período" /> : null}
            {cf.events.map((e, i) => (
              <React.Fragment key={`${e.date}-${i}`}>
                {i > 0 ? <Divider /> : null}
                <ListRow
                  title={e.label} subtitle={e.date}
                  icon={e.amount < 0 ? 'arrow-up-outline' : 'arrow-down-outline'} tone={e.amount < 0 ? 'danger' : 'success'}
                  right={formatCOP(e.amount)} rightColor={e.amount < 0 ? colors.dangerText : colors.successText}
                />
              </React.Fragment>
            ))}
          </Card>
        </>
      ) : null}
    </Screen>
  );
}