import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { addMonthKey, monthKey } from '@finzen/core';
import { AppText, Button, Card, Field, MoneyField, ScreenHeader } from '../src/components/ui';
import { useFocusData } from '../src/hooks/useFocusData';
import { addWish, deleteWish, getWishPlan, markBought, type WishView } from '../src/services/wishlist';
import { useTheme } from '../src/theme/ThemeProvider';
import { formatCOP, parseDigits } from '../src/utils/format';

const PRIORITY = { 1: 'Alta', 2: 'Media', 3: 'Baja' } as const;

export default function WishlistScreen() {
  const { colors } = useTheme();
  const [v, reload] = useFocusData(getWishPlan, null as WishView | null);
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [priority, setPriority] = useState<1 | 2 | 3>(2);

  const save = async () => {
    try {
      await addWish(name, parseDigits(price), priority);
      setName(''); setPrice('');
      reload();
    } catch (e) {
      Alert.alert('Datos inválidos', e instanceof Error ? e.message : 'Revisa los campos');
    }
  };
  const eta = (months: number | null) =>
    months == null ? 'Sin ahorro mensual no hay fecha' : months === 0 ? 'Ya alcanza' : `En ${months} ${months === 1 ? 'mes' : 'meses'} (${addMonthKey(monthKey(), months)})`;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }} keyboardShouldPersistTaps="handled">
        <ScreenHeader title="Lista de deseos" />
        <AppText color={colors.textSecondary}>
          Lo que quieres comprar, en orden de prioridad. Calculo cuándo puedes pagarlo sin tocar tu colchón de 3 meses de gastos y con lo que te sobra cada mes.
        </AppText>
        {v && (
          <Card style={{ gap: 2 }}>
            <AppText variant="caption" color={colors.textSecondary}>Disponible hoy (sobre el colchón): {formatCOP(v.available)}</AppText>
            <AppText variant="caption" color={colors.textSecondary}>Te sobra al mes: {formatCOP(v.monthly)}</AppText>
          </Card>
        )}
        {v?.rows.map((r) => (
          <Card key={r.id} style={{ gap: 4 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <AppText>{r.name}</AppText>
              <AppText>{formatCOP(r.price)}</AppText>
            </View>
            <AppText variant="caption" color={r.months === 0 ? colors.success : colors.textSecondary}>
              Prioridad {PRIORITY[r.priority as 1 | 2 | 3] ?? r.priority} · {eta(r.months)}
            </AppText>
            <View style={{ flexDirection: 'row', gap: 16 }}>
              <Pressable onPress={async () => { await markBought(r.id); reload(); }}><AppText variant="caption" color={colors.primary}>Ya lo compré</AppText></Pressable>
              <Pressable onPress={async () => { await deleteWish(r.id); reload(); }}><AppText variant="caption" color={colors.danger}>Eliminar</AppText></Pressable>
            </View>
          </Card>
        ))}
        <Card>
          <AppText variant="subtitle">Agregar deseo</AppText>
          <Field label="¿Qué quieres comprar?" value={name} onChangeText={setName} />
          <MoneyField label="Precio (COP)" value={price} onChange={setPrice} />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {([1, 2, 3] as const).map((p) => (
              <View key={p} style={{ flex: 1 }}><Button variant={priority === p ? 'primary' : 'ghost'} label={PRIORITY[p]} onPress={() => setPriority(p)} /></View>
            ))}
          </View>
          <Button label="Guardar deseo" onPress={save} />
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}