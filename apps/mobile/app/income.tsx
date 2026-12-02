import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText, Button, Card, Field, MoneyField, ScreenHeader } from '../src/components/ui';
import { useFocusData } from '../src/hooks/useFocusData';
import { addIncome, deleteIncome, listIncome, totalIncome, type IncomeSource } from '../src/services/income';
import { useTheme } from '../src/theme/ThemeProvider';
import { formatCOP, parseDigits } from '../src/utils/format';

export default function IncomeScreen() {
  const { colors } = useTheme();
  const [list, reload] = useFocusData(listIncome, [] as IncomeSource[]);
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [day, setDay] = useState('');

  const save = async () => {
    try {
      await addIncome(name, parseDigits(amount), Number.parseInt(day, 10));
      setName(''); setAmount(''); setDay('');
      reload();
    } catch (e) {
      Alert.alert('Datos inválidos', e instanceof Error ? e.message : 'Revisa los campos');
    }
  };
  const remove = (i: IncomeSource) =>
    Alert.alert('Eliminar ingreso fijo', `¿Eliminar "${i.name}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: async () => { await deleteIncome(i.id); reload(); } },
    ]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }} keyboardShouldPersistTaps="handled">
        <ScreenHeader title="Ingresos fijos" />
        <AppText color={colors.textSecondary}>
          Lo que recibes cada mes (sueldo, arriendo, mesada). Se suman al flujo de caja para que la proyección sea más realista. Si te pagan quincenal, agrega dos, uno por cada día.
        </AppText>
        <Card>
          <AppText variant="subtitle">Total al mes</AppText>
          <AppText variant="big" color={colors.success}>{formatCOP(totalIncome(list))}</AppText>
        </Card>
        {list.map((i) => (
          <Card key={i.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View>
              <AppText>{i.name}</AppText>
              <AppText variant="caption" color={colors.textSecondary}>Llega el día {i.day_of_month} de cada mes</AppText>
            </View>
            <View style={{ alignItems: 'flex-end', gap: 8 }}>
              <AppText color={colors.success}>{formatCOP(i.amount)}</AppText>
              <Pressable onPress={() => remove(i)}><AppText variant="caption" color={colors.danger}>Eliminar</AppText></Pressable>
            </View>
          </Card>
        ))}
        <Card>
          <AppText variant="subtitle">Agregar ingreso</AppText>
          <Field label="Nombre (ej. Sueldo, Arriendo local)" value={name} onChangeText={setName} />
          <MoneyField label="Monto (COP)" value={amount} onChange={setAmount} />
          <Field label="Día del mes (1-31)" value={day} onChangeText={setDay} keyboardType="numeric" placeholder="Ej. 30" />
          <Button label="Guardar ingreso" onPress={save} />
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}