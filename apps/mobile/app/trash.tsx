import React from 'react';
import { Alert, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText, Button, Card, ScreenHeader } from '../src/components/ui';
import { useFocusData } from '../src/hooks/useFocusData';
import { listTrash, restoreTransaction, type TrashRow } from '../src/services/maintenance';
import { useTheme } from '../src/theme/ThemeProvider';
import { formatCOP } from '../src/utils/format';

export default function Trash() {
  const { colors } = useTheme();
  const [rows, reload] = useFocusData<TrashRow[]>(listTrash, []);

  const restore = (r: TrashRow) => {
    void restoreTransaction(r.id).then((ok) => {
      if (!ok) Alert.alert('No se pudo restaurar', 'Su deuda o plan ya no existe o es una transferencia. Regístralo de nuevo a mano.');
      reload();
    });
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }}>
        <ScreenHeader title="Papelera" />
        <AppText color={colors.textSecondary}>Movimientos borrados en los últimos 30 días. Al restaurar, vuelven a mover el saldo.</AppText>
        {rows.length === 0 && <Card><AppText color={colors.success}>La papelera está vacía.</AppText></Card>}
        {rows.map((r) => (
          <Card key={r.id}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <View style={{ flexShrink: 1 }}>
                <AppText>{r.merchant ?? 'Sin descripción'}</AppText>
                <AppText variant="caption" color={colors.textSecondary}>
                  Borrado {new Date(r.deleted_at).toLocaleDateString('es-CO')}
                </AppText>
              </View>
              <AppText color={r.type === 'income' ? colors.success : colors.danger}>
                {r.type === 'income' ? '+' : '-'}{formatCOP(r.amount)}
              </AppText>
            </View>
            {r.restorable
              ? <Button variant="ghost" label="Restaurar" onPress={() => restore(r)} />
              : <AppText variant="caption" color={colors.textSecondary}>No se puede restaurar (transferencia o plan de cuotas).</AppText>}
          </Card>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}