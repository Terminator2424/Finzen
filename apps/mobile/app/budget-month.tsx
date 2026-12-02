import React, { useState } from 'react';
import { ScrollView, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText, Button, Card, MoneyField, ScreenHeader } from '../src/components/ui';
import { useFocusData } from '../src/hooks/useFocusData';
import { getCarryoverEnabled, listMonthBudgets, setCarryoverEnabled, setMonthBudget, type MonthBudgetLine } from '../src/services/planning';
import { monthKey } from '../src/services/transactions';
import { useTheme } from '../src/theme/ThemeProvider';
import { formatCOP, groupDigits, parseDigits } from '../src/utils/format';

async function loadAll(): Promise<{ lines: MonthBudgetLine[]; carry: boolean }> {
  return { lines: await listMonthBudgets(monthKey()), carry: await getCarryoverEnabled() };
}

export default function BudgetMonthScreen() {
  const { colors } = useTheme();
  const month = monthKey();
  const [data, reload] = useFocusData(loadAll, { lines: [] as MonthBudgetLine[], carry: false });
  const [vals, setVals] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(false);

  const save = async () => {
    for (const l of data.lines) {
      if (vals[l.categoryId] === undefined) continue;
      const v = parseDigits(vals[l.categoryId] ?? '');
      await setMonthBudget(l.categoryId, month, v > 0 ? v : null);
    }
    setVals({}); setSaved(true); reload();
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }} keyboardShouldPersistTaps="handled">
        <ScreenHeader title={`Presupuesto de ${month}`} />
        <AppText color={colors.textSecondary}>
          Cambia el presupuesto solo para este mes (por ejemplo diciembre). Déjalo vacío para usar el fijo. Los presupuestos fijos se editan en "Presupuestos mensuales".
        </AppText>
        <Card style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <AppText>Arrastrar sobrante del mes anterior</AppText>
            <Switch value={data.carry} onValueChange={async (v) => { await setCarryoverEnabled(v); reload(); }} />
          </View>
          <AppText variant="caption" color={colors.textSecondary}>Lo que no gastaste el mes pasado en cada categoría se suma a este mes.</AppText>
        </Card>
        {data.lines.length === 0 && <Card><AppText>Primero crea presupuestos en "Presupuestos mensuales".</AppText></Card>}
        {data.lines.map((l) => (
          <Card key={l.categoryId} style={{ gap: 4 }}>
            <AppText>{l.name}</AppText>
            <AppText variant="caption" color={colors.textSecondary}>
              Fijo {formatCOP(l.base)}{l.override != null ? ` · este mes ${formatCOP(l.override)}` : ''}{l.carry > 0 ? ` · arrastre +${formatCOP(l.carry)}` : ''}
            </AppText>
            <AppText variant="caption" color={colors.primary}>Disponible este mes: {formatCOP((l.override ?? l.base) + l.carry)}</AppText>
            <MoneyField
              label="Solo este mes"
              value={vals[l.categoryId] ?? (l.override != null ? groupDigits(String(l.override)) : '')}
              onChange={(t: string) => { setSaved(false); setVals((s) => ({ ...s, [l.categoryId]: t })); }}
            />
          </Card>
        ))}
        <Button label={saved ? '✓ Guardado' : 'Guardar este mes'} onPress={save} />
      </ScrollView>
    </SafeAreaView>
  );
}