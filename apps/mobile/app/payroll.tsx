import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { payrollBreakdown, SMMLV_2026 } from '@finzen/core';
import { AppText, Card, MoneyField, ScreenHeader } from '../src/components/ui';
import { useTheme } from '../src/theme/ThemeProvider';
import { formatCOP, parseDigits } from '../src/utils/format';

export default function PayrollScreen() {
  const { colors } = useTheme();
  const [salary, setSalary] = useState('');
  const r = payrollBreakdown({ salary: parseDigits(salary) });
  const row = (label: string, v: number, color?: string) => (
    <View key={label} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      <AppText variant="caption">{label}</AppText>
      <AppText variant="caption" color={color}>{formatCOP(v)}</AppText>
    </View>
  );
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }} keyboardShouldPersistTaps="handled">
        <ScreenHeader title="Mi sueldo neto y prestaciones" />
        <AppText color={colors.textSecondary}>
          Para empleados con contrato laboral en Colombia (referencia: salario mínimo 2026 de {formatCOP(SMMLV_2026)}). Es orientativo: no incluye retención en la fuente, libranzas ni otras deducciones.
        </AppText>
        <Card><MoneyField label="Salario mensual bruto (COP)" value={salary} onChange={setSalary} /></Card>
        {r.salary > 0 && (
          <>
            <Card style={{ gap: 4 }}>
              <AppText variant="subtitle">Te llega al mes (aprox.)</AppText>
              <AppText variant="big" color={colors.primary}>{formatCOP(r.net)}</AppText>
              {row('Salario', r.salary)}
              {r.transportAid > 0 && row('Auxilio de transporte', r.transportAid)}
              {row('Salud (4 %)', -r.health, colors.danger)}
              {row('Pensión (4 %)', -r.pension, colors.danger)}
              {r.solidarity > 0 && row('Fondo de solidaridad', -r.solidarity, colors.danger)}
            </Card>
            <Card style={{ gap: 4 }}>
              <AppText variant="subtitle">Lo que se causa a tu favor cada mes</AppText>
              {row('Cesantías', r.monthly.cesantias)}
              {row('Intereses de cesantías', r.monthly.interesesCesantias)}
              {row('Prima de servicios', r.monthly.prima)}
              {row('Vacaciones', r.monthly.vacaciones)}
              <AppText variant="caption" color={colors.textSecondary}>Prima de cada semestre (junio y diciembre): {formatCOP(r.primaSemestral)}.</AppText>
            </Card>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}