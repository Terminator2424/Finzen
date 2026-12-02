import React from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { BudgetSuggestion } from '@finzen/core';
import { AppText, Button, Card, ScreenHeader } from '../src/components/ui';
import { useFocusData } from '../src/hooks/useFocusData';
import { applySuggestions, getBudgetSuggestions } from '../src/services/budgetSuggest';
import { useTheme } from '../src/theme/ThemeProvider';
import { formatCOP } from '../src/utils/format';

export default function BudgetSuggestScreen() {
  const { colors } = useTheme();
  const [list, reload] = useFocusData(getBudgetSuggestions, [] as BudgetSuggestion[]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }}>
        <ScreenHeader title="Presupuestos sugeridos" />
        <AppText color={colors.textSecondary}>
          Calculados con lo que realmente gastaste en los últimos 3 meses, más un 10 % de margen. Al aplicar uno se guarda como presupuesto mensual fijo.
        </AppText>
        {list.length === 0 && <Card><AppText>No tengo sugerencias nuevas: necesito al menos 2 meses con gastos en una categoría, o ya tienes presupuestos parecidos.</AppText></Card>}
        {list.length > 1 && <Button label="Aplicar todos" onPress={async () => { await applySuggestions(list); reload(); }} />}
        {list.map((s) => (
          <Card key={s.categoryId} style={{ gap: 4 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <AppText>{s.name}</AppText>
              <Pressable onPress={async () => { await applySuggestions([s]); reload(); }}>
                <AppText color={colors.primary}>Aplicar</AppText>
              </Pressable>
            </View>
            <AppText variant="big" color={colors.primary}>{formatCOP(s.suggested)}</AppText>
            <AppText variant="caption" color={colors.textSecondary}>
              Gastas en promedio {formatCOP(s.average)}{s.current != null ? ` · hoy tienes ${formatCOP(s.current)}` : ' · sin presupuesto'}
            </AppText>
          </Card>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}