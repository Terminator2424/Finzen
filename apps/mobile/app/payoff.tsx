import React, { useState } from 'react';
import { ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { compareStrategies, type StrategyResult } from '@finzen/core';
import { AppText, Card, MoneyField, ScreenHeader } from '../src/components/ui';
import { useFocusData } from '../src/hooks/useFocusData';
import { listStrategyDebts, type StrategyDebtRow } from '../src/services/forecast';
import { useTheme } from '../src/theme/ThemeProvider';
import { formatCOP, parseDigits } from '../src/utils/format';

export default function PayoffScreen() {
  const { colors } = useTheme();
  const [debts] = useFocusData(listStrategyDebts, [] as StrategyDebtRow[]);
  const [extra, setExtra] = useState('');
  const cmp = debts.length > 0 ? compareStrategies(debts, parseDigits(extra)) : null;

  const box = (title: string, desc: string, r: StrategyResult) => (
    <Card style={{ gap: 6 }}>
      <AppText variant="subtitle">{title}</AppText>
      <AppText variant="caption" color={colors.textSecondary}>{desc}</AppText>
      {r.neverPaysOff ? (
        <AppText color={colors.danger}>Con este presupuesto la deuda no se termina de pagar: aumenta el extra.</AppText>
      ) : (
        <>
          <AppText>{r.months} meses · intereses {formatCOP(r.totalInterest)}</AppText>
          {r.order.map((o, i) => (
            <AppText key={o.id} variant="caption">{i + 1}. {o.name} — se liquida en el mes {o.month}</AppText>
          ))}
        </>
      )}
    </Card>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }} keyboardShouldPersistTaps="handled">
        <ScreenHeader title="Avalancha vs. bola de nieve" />
        <AppText color={colors.textSecondary}>
          Paga el mínimo en todas y manda el extra a la primera de la lista; al liquidar una deuda, su cuota pasa a la siguiente.
          Avalancha ahorra más intereses; bola de nieve cierra deudas más rápido y motiva.
        </AppText>
        {debts.length === 0 ? <Card><AppText>No tienes deudas activas.</AppText></Card> : (
          <>
            <Card>
              <MoneyField label="Extra que puedes pagar cada mes (COP)" value={extra} onChange={setExtra} />
              {debts.some((d) => d.estimated) && (
                <AppText variant="caption" color={colors.textSecondary}>Algunas deudas no tienen cuota registrada; se estimó el mínimo.</AppText>
              )}
            </Card>
            {cmp && (
              <>
                {box('Avalancha (mayor interés primero)', 'Menor costo total.', cmp.avalanche)}
                {box('Bola de nieve (menor saldo primero)', 'Victorias rápidas.', cmp.snowball)}
                {!cmp.avalanche.neverPaysOff && !cmp.snowball.neverPaysOff && (
                  <Card>
                    <AppText color={colors.primary}>
                      {cmp.interestDifference > 0
                        ? `La avalancha te ahorra ${formatCOP(cmp.interestDifference)} en intereses frente a la bola de nieve.`
                        : 'Las dos estrategias cuestan lo mismo en intereses: elige la que te motive más.'}
                    </AppText>
                  </Card>
                )}
              </>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}