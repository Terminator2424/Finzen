import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText, Button, Card, Field, ScreenHeader } from '../src/components/ui';
import { useFocusData } from '../src/hooks/useFocusData';
import { useTheme } from '../src/theme/ThemeProvider';

import { addCategory, deleteCategory, listAllCategories, renameCategory } from '../src/services/planning';

export default function CategoriesScreen() {
  const { colors } = useTheme();
  const [cats, reload] = useFocusData(listAllCategories, []);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<'expense' | 'income'>('expense');
  const [editing, setEditing] = useState<string | null>(null);
  const [newName, setNewName] = useState('');

  const wrap = async (fn: () => Promise<void>) => {
    try { await fn(); reload(); } catch (e) { Alert.alert('No se pudo', e instanceof Error ? e.message : 'Error'); }
  };
  const remove = (id: string, label: string) =>
    Alert.alert('Eliminar categoría', `¿Eliminar "${label}"? Sus movimientos quedarán sin categoría.`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: () => wrap(() => deleteCategory(id)) },
    ]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }} keyboardShouldPersistTaps="handled">
        <ScreenHeader title="Mis categorías" />
        <AppText color={colors.textSecondary}>Las del sistema no se pueden editar; las tuyas sí.</AppText>
        {cats.map((c) => (
          <Card key={c.id} style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <AppText>{c.name}</AppText>
              <AppText variant="caption" color={colors.textSecondary}>{c.kind === 'income' ? 'Ingreso' : 'Gasto'}{c.is_system ? ' · sistema' : ''}</AppText>
            </View>
            {!c.is_system && editing !== c.id && (
              <View style={{ flexDirection: 'row', gap: 16 }}>
                <Pressable onPress={() => { setEditing(c.id); setNewName(c.name); }}><AppText variant="caption" color={colors.primary}>Renombrar</AppText></Pressable>
                <Pressable onPress={() => remove(c.id, c.name)}><AppText variant="caption" color={colors.danger}>Eliminar</AppText></Pressable>
              </View>
            )}
            {editing === c.id && (
              <>
                <Field label="Nuevo nombre" value={newName} onChangeText={setNewName} />
                <Button label="Guardar nombre" onPress={() => wrap(async () => { await renameCategory(c.id, newName); setEditing(null); })} />
              </>
            )}
          </Card>
        ))}
        <Card>
          <AppText variant="subtitle">Nueva categoría</AppText>
          <Field label="Nombre" value={name} onChangeText={setName} />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1 }}><Button variant={kind === 'expense' ? 'primary' : 'ghost'} label="Gasto" onPress={() => setKind('expense')} /></View>
            <View style={{ flex: 1 }}><Button variant={kind === 'income' ? 'primary' : 'ghost'} label="Ingreso" onPress={() => setKind('income')} /></View>
          </View>
          <Button label="Crear categoría" onPress={() => wrap(async () => { await addCategory(name, kind); setName(''); })} />
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}