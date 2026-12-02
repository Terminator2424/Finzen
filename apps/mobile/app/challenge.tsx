import React, { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { challengeAmount, challengeTotals, type ChallengeState } from '@finzen/core';
import { AppText, Button, Card, MoneyField, ScreenHeader } from '../src/components/ui';
import { useFocusData } from '../src/hooks/useFocusData';
import { getChallenge, setChallengeBase, toggleChallengeWeek } from '../src/services/challenge';
import { useTheme } from '../src/theme/ThemeProvider';
import { formatCOP, parseDigits } from '../src/utils/format';

export default function ChallengeScreen() {
  const { colors } = useTheme();
  const [state, reload] = useFocusData(getChallenge, { base: 1000, done: [] } as ChallengeState);
  const [base, setBase] = useState('');
  const t = challengeTotals(state);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }} keyboardShouldPersistTaps="handled">
        <ScreenHeader title="Reto de 52 semanas" />
        <AppText color={colors.textSecondary}>
          La semana 1 apartas 1 × tu base, la semana 2 apartas 2 ×, y así hasta la 52. Marca cada semana cuando guardes el dinero (en la cuenta o la alcancía que quieras).
        </AppText>
        <Card style={{ gap: 4 }}>
          <AppText variant="subtitle">Llevas</AppText>
          <AppText variant="big" color={colors.primary}>{formatCOP(t.saved)}</AppText>
          <AppText variant="caption" color={colors.textSecondary}>
            de {formatCOP(t.total)} ({Math.round(t.progress * 100)} %){t.nextWeek ? ` · sigue la semana ${t.nextWeek}: ${formatCOP(challengeAmount(t.nextWeek, state.base))}` : ' · ¡reto completado!'}
          </AppText>
        </Card>
        <Card>
          <MoneyField label={`Base por semana (hoy ${formatCOP(state.base)})`} value={base} onChange={setBase} />
          <Button label="Cambiar base" onPress={async () => { const v = parseDigits(base); if (v > 0) { await setChallengeBase(v); setBase(''); reload(); } }} />
        </Card>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {Array.from({ length: 52 }, (_, i) => i + 1).map((w) => {
            const done = state.done.includes(w);
            return (
              <Pressable
                key={w}
                onPress={async () => { await toggleChallengeWeek(w); reload(); }}
                style={{ width: '22%', paddingVertical: 8, borderRadius: 8, alignItems: 'center', borderWidth: 1, borderColor: colors.border, backgroundColor: done ? colors.primary : 'transparent' }}
              >
                <AppText variant="caption" color={done ? colors.background : colors.textSecondary}>S{w}</AppText>
                <AppText variant="caption" color={done ? colors.background : colors.textSecondary}>{formatCOP(challengeAmount(w, state.base))}</AppText>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}