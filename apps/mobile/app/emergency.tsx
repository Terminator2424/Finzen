import React, { useState } from 'react';
import { ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText, Card, Field, ScreenHeader } from '../src/components/ui';
import { useFocusData } from '../src/hooks/useFocusData';
import { getEmergencyBase, planEmergency, type EmergencyBase } from '../src/services/habits';
import { useTheme } from '../src/theme/ThemeProvider';
import { formatCOP, parseDigits } from '../src/utils/format';

export default function EmergencyScreen() {
  const { colors } = useTheme();
  const [base] = useFocusData(getEmergencyBase, null as EmergencyBase | null);
  const [months, setMonths] = useState('6');
  const [save, setSave] = useState('');
  const m = Math.max(1, Number.parseInt(months, 10) || 6);
  const p = base ? planEmergency(base, m, save.trim() === '' ? base.free : parseDigits(save)) : null;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }} keyboardShouldPersistTaps="handled">
        <ScreenHeader title="Fondo de emergencia" />
        <AppText color={colors.textSecondary}>Meta: cubrir varios meses de gastos por si pierdes el ingreso. Se calcula con tu gasto promedio de los últimos meses y el saldo de tus cuentas.</AppText>
        <Card>
          <Field label="Meses de gastos que quieres cubrir (3 a 12)" value={months} onChangeText={setMonths} keyboardType="numeric" />
          <Field label={`Cuánto puedes ahorrar al mes (vacío = lo que te sobra: ${formatCOP(base?.free ?? 0)})`} value={save} onChangeText={setSave} keyboardType="numeric" />
        </Card>
        {base && base.avgExpense === 0 && <Card><AppText color={colors.textSecondary}>Aún no tengo gastos registrados para calcular tu meta.</AppText></Card>}
        {p && base && base.avgExpense > 0 && (
          <>
            <Card style={{ gap: 4 }}>
              <AppText variant="subtitle">Tu meta</AppText>
              <AppText variant="big" color={colors.primary}>{formatCOP(p.target)}</AppText>
              <AppText variant="caption" color={colors.textSecondary}>Hoy tienes {formatCOP(base.liquid)} en cuentas: cubres {(p.coverageMonths ?? 0).toFixed(1)} meses.</AppText>
            </Card>
            <Card style={{ gap: 4 }}>
              {p.done ? <AppText color={colors.success}>¡Ya tienes tu fondo de emergencia completo!</AppText> : (
                <>
                  <AppText>Te faltan {formatCOP(p.missing)}.</AppText>
                  <AppText color={colors.textSecondary}>
                    {p.monthsToReach == null ? 'Indica cuánto puedes ahorrar al mes para calcular la fecha.' : `Ahorrando ${formatCOP(save.trim() === '' ? base.free : parseDigits(save))} al mes llegas en ${p.monthsToReach} ${p.monthsToReach === 1 ? 'mes' : 'meses'}.`}
                  </AppText>
                </>
              )}
            </Card>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}