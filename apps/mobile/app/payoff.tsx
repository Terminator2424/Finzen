import React from 'react';
import { ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText, Card, ScreenHeader } from '../src/components/ui';
import { useFocusData } from '../src/hooks/useFocusData';
import { useTheme } from '../src/theme/ThemeProvider';
import { formatCOP } from '../src/utils/format';

import { rankDebts } from '@finzen/core';
import { getDb } from '../src/services/db';

interface D { id: string; name: string; balance: number; monthly_rate: number }
const load = async (): Promise<D[]> =>
  (await getDb()).getAllAsync<D>("SELECT id,name,balance,monthly_rate FROM debts WHERE deleted_at IS NULL AND status='active' AND balance>0");

export default function PayoffScreen() {
  const { colors } = useTheme();
  const [debts] = useFocusData(load, []);
  const byId = new Map(debts.map((d) => [d.id, d]));
  const rank = (m: 'avalanche' | 'snowball') =>
    rankDebts(debts.map((d) => ({ id: d.id, balance: d.balance, monthlyRate: d.monthly_rate })), m).map((r) => byId.get(r.id)!);
  const box = (title: string, desc: string, list: D[]) => (
    <Card style={{ gap: 6 }}>
      <AppText variant="subtitle">{title}</AppText>
      <AppText variant="caption" color={colors.textSecondary}>{desc}</AppText>
      {list.map((d, i) => (
        <AppText key={d.id}>{i + 1}. {d.name} · {formatCOP(d.balance)} · {(d.monthly_rate * 100).toFixed(2)}% mensual</AppText>
      ))}
    </Card>
  );
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }}>
        <ScreenHeader title="Avalancha vs. bola de nieve" />
        <AppText color={colors.textSecondary}>
          Paga el mínimo en todas y manda el dinero extra a la primera de la lista. Avalancha ahorra más intereses; bola de nieve cierra deudas más rápido y motiva.
        </AppText>
        {debts.length === 0 ? <Card><AppText>No tienes deudas activas.</AppText></Card> : (
          <>
            {box('Avalancha (mayor interés primero)', 'Mínimo costo total.', rank('avalanche'))}
            {box('Bola de nieve (menor saldo primero)', 'Victorias rápidas.', rank('snowball'))}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}