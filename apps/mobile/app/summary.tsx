import React, { useState } from 'react';
import { View } from 'react-native';
import { addMonthKey, monthKey } from '@finzen/core';
import { AppText, Card, Divider, ListRow, Screen, ScreenHeader, SectionHeader, Segmented } from '../src/components/ui';
import { useFocusData } from '../src/hooks/useFocusData';
import { getMonthSummary } from '../src/services/monthSummary';
import { useTheme } from '../src/theme/ThemeProvider';
import { space } from '../src/theme/tokens';
import { formatCOP } from '../src/utils/format';

const loadBoth = async () => {
  const m = monthKey();
  return { now: await getMonthSummary(m), last: await getMonthSummary(addMonthKey(m, -1)) };
};

type Which = 'now' | 'last';

export default function SummaryScreen() {
  const { colors } = useTheme();
  const [data] = useFocusData(loadBoth, null as Awaited<ReturnType<typeof loadBoth>> | null);
  const [which, setWhich] = useState<Which>('now');
  const s = data ? data[which] : null;

  return (
    <Screen>
      <ScreenHeader title="Resumen del mes" />
      <Segmented<Which> options={[{ id: 'now', label: 'Este mes' }, { id: 'last', label: 'Mes pasado' }]} value={which} onChange={setWhich} />
      {s ? (
        <>
          <Card variant="hero" style={{ gap: space.xs }}>
            <AppText variant="label" color={colors.onPrimary} style={{ opacity: 0.9 }}>{s.month} · {s.saved >= 0 ? 'Te quedó' : 'Te faltó'}</AppText>
            <AppText variant="big" color={colors.onPrimary} numberOfLines={1} adjustsFontSizeToFit>{formatCOP(s.saved)}</AppText>
            <View style={{ flexDirection: 'row', gap: space.lg, marginTop: space.sm }}>
              <View style={{ flex: 1 }}>
                <AppText variant="caption" color={colors.onPrimary} style={{ opacity: 0.85 }}>Ingresos</AppText>
                <AppText color={colors.onPrimary} style={{ fontWeight: '700' }} numberOfLines={1} adjustsFontSizeToFit>{formatCOP(s.income)}</AppText>
              </View>
              <View style={{ flex: 1 }}>
                <AppText variant="caption" color={colors.onPrimary} style={{ opacity: 0.85 }}>Gastos</AppText>
                <AppText color={colors.onPrimary} style={{ fontWeight: '700' }} numberOfLines={1} adjustsFontSizeToFit>{formatCOP(s.expense)}</AppText>
              </View>
            </View>
          </Card>
          {s.highlights.length > 0 ? (
            <Card style={{ gap: space.md }}>
              {s.highlights.map((h) => (
                <View key={h} style={{ flexDirection: 'row', gap: space.sm }}>
                  <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: colors.primary, marginTop: 8 }} />
                  <View style={{ flex: 1 }}><AppText>{h}</AppText></View>
                </View>
              ))}
            </Card>
          ) : null}
          {s.topCategories.length > 0 ? (
            <>
              <SectionHeader title="Donde más gastaste" />
              <Card style={{ gap: 0, paddingVertical: space.xs }}>
                {s.topCategories.map((c, i) => (
                  <React.Fragment key={c.name}>
                    {i > 0 ? <Divider /> : null}
                    <ListRow title={c.name} subtitle={`${Math.round(c.share * 100)} % de tus gastos`} icon="pricetag-outline" right={formatCOP(c.total)} />
                  </React.Fragment>
                ))}
              </Card>
            </>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}