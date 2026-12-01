import React from 'react';
import { Alert, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText, Button, Card, ScreenHeader } from '../src/components/ui';
import { useFocusData } from '../src/hooks/useFocusData';
import { deleteDuplicate, dismissDuplicate, findDuplicates, type DupPair } from '../src/services/maintenance';
import { useTheme } from '../src/theme/ThemeProvider';
import { formatCOP } from '../src/utils/format';

export default function Duplicates() {
  const { colors } = useTheme();
  const [pairs, reload] = useFocusData<DupPair[]>(findDuplicates, []);

  const del = (id: string) =>
    Alert.alert('Borrar este movimiento', 'Se revierte su efecto en el saldo. Puedes recuperarlo desde la Papelera.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Borrar', style: 'destructive', onPress: () => {
        void deleteDuplicate(id).then((ok) => {
          if (!ok) Alert.alert('No se puede', 'Pertenece a un plan de cuotas. Elimínalo desde Deudas.');
          reload();
        });
      } },
    ]);

  const side = (s: DupPair['a']) => (
    <View style={{ gap: 4 }}>
      <AppText>{s.merchant ?? 'Sin descripción'}</AppText>
      <AppText variant="caption" color={colors.textSecondary}>
        {new Date(s.at).toLocaleString('es-CO')} · {s.account ?? 'Sin cuenta'}
      </AppText>
      <Button variant="ghost" label="Borrar este" onPress={() => del(s.id)} />
    </View>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }}>
        <ScreenHeader title="Posibles duplicados" />
        <AppText color={colors.textSecondary}>
          Mismo monto y tipo, leídos con menos de 10 minutos de diferencia. Si son el mismo gasto, borra uno.
        </AppText>
        {pairs.length === 0 && <Card><AppText color={colors.success}>No se encontraron duplicados.</AppText></Card>}
        {pairs.map((p) => (
          <Card key={p.key}>
            <AppText variant="subtitle" color={p.type === 'income' ? colors.success : colors.danger}>
              {p.type === 'income' ? '+' : '-'}{formatCOP(p.amount)}
            </AppText>
            {side(p.a)}
            {side(p.b)}
            <Button label="No es duplicado" onPress={() => { void dismissDuplicate(p.key).then(reload); }} />
          </Card>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}