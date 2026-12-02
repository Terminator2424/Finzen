import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText, Button, Card, Field, MoneyField, ScreenHeader } from '../src/components/ui';
import { useFocusData } from '../src/hooks/useFocusData';
import { useTheme } from '../src/theme/ThemeProvider';
import { formatCOP, parseDigits } from '../src/utils/format';

import { addGoal, contributeGoalReal, deleteGoal, goalView, listGoals, setGoalAccount } from '../src/services/planning';
import { listAccounts, type Account } from '../src/services/repo';

async function loadAll() {
  return { goals: await listGoals(), accounts: await listAccounts() };
}

export default function GoalsScreen() {
  const { colors } = useTheme();
  const [data, reload] = useFocusData(loadAll, { goals: [] as Awaited<ReturnType<typeof listGoals>>, accounts: [] as Account[] });
  const { goals, accounts } = data;
  const [fromId, setFromId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [due, setDue] = useState('');
  const [add, setAdd] = useState<Record<string, string>>({});

  const save = async () => {
    const v = parseDigits(target);
    const d = due.trim();
    if (!name.trim() || !v || (d && !/^\d{4}-\d{2}-\d{2}$/.test(d))) {
      Alert.alert('Datos inválidos', 'Pon nombre, meta mayor a 0 y la fecha como AAAA-MM-DD (opcional).');
      return;
    }
    await addGoal(name, v, d || null);
    setName(''); setTarget(''); setDue('');
    reload();
  };
  const contribute = async (id: string, sign: 1 | -1) => {
    const v = parseDigits(add[id] ?? '');
    if (!v) return;
    try {
      await contributeGoalReal(id, fromId ?? accounts.find((a) => a.id !== goals.find((g) => g.id === id)?.account_id)?.id ?? null, v, sign);
    } catch (e) {
      Alert.alert('No se pudo', e instanceof Error ? e.message : 'Error');
      return;
    }
    setAdd((s) => ({ ...s, [id]: '' }));
    reload();
  };
  const remove = (id: string, label: string) =>
    Alert.alert('Eliminar meta', `¿Eliminar "${label}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: async () => { await deleteGoal(id); reload(); } },
    ]);

  const totalSaved = goals.reduce((s, g) => s + g.saved, 0);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }} keyboardShouldPersistTaps="handled">
        <ScreenHeader title="Metas de ahorro" />
        <AppText color={colors.textSecondary}>
          Por defecto es un apartado informativo. Si eliges la cuenta donde vive la meta (por ejemplo "Ahorros"), Apartar y Retirar mueven plata real entre cuentas.
        </AppText>
        <Card>
          <AppText variant="subtitle">Total apartado</AppText>
          <AppText variant="big" color={colors.primary}>{formatCOP(totalSaved)}</AppText>
        </Card>
        {goals.map((g) => {
          const p = goalView(g);
          return (
            <Card key={g.id} style={{ gap: 8 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <AppText>{g.name}</AppText>
                <Pressable onPress={() => remove(g.id, g.name)}><AppText variant="caption" color={colors.danger}>Eliminar</AppText></Pressable>
              </View>
              <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.border, overflow: 'hidden' }}>
                <View style={{ width: `${Math.round(p.ratio * 100)}%`, height: 8, backgroundColor: p.status === 'done' ? colors.success : colors.primary }} />
              </View>
              <AppText variant="caption" color={colors.textSecondary}>
                {formatCOP(g.saved)} de {formatCOP(g.target)} ({Math.round(p.ratio * 100)}%)
              </AppText>
              {p.status === 'done' && <AppText color={colors.success}>¡Meta cumplida!</AppText>}
              {p.status === 'late' && <AppText color={colors.danger}>La fecha ya pasó; te faltan {formatCOP(p.remaining)}.</AppText>}
              {p.status === 'on_track' && p.monthlyNeeded != null && (
                <AppText variant="caption" color={colors.textSecondary}>
                  Aparta {formatCOP(p.monthlyNeeded)} al mes durante {p.monthsLeft} {p.monthsLeft === 1 ? 'mes' : 'meses'} para llegar el {g.due_date}.
                </AppText>
              )}
              {accounts.length > 0 && (
                <Pressable onPress={async () => {
                  const ids: (string | null)[] = [null, ...accounts.map((a) => a.id)];
                  await setGoalAccount(g.id, ids[(ids.indexOf(g.account_id) + 1) % ids.length] ?? null);
                  reload();
                }}>
                  <AppText variant="caption" color={colors.primary}>
                    Vive en: {accounts.find((a) => a.id === g.account_id)?.name ?? 'solo apartado (no mueve plata)'} (toca para cambiar)
                  </AppText>
                </Pressable>
              )}
              <MoneyField label="Monto" value={add[g.id] ?? ''} onChange={(t: string) => setAdd((s) => ({ ...s, [g.id]: t }))} />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <View style={{ flex: 1 }}><Button label="Apartar" onPress={() => contribute(g.id, 1)} /></View>
                <View style={{ flex: 1 }}><Button label="Retirar" onPress={() => contribute(g.id, -1)} /></View>
              </View>
            </Card>
          );
        })}
        {accounts.length > 1 && (
          <Pressable onPress={() => {
            const ids: (string | null)[] = [null, ...accounts.map((a) => a.id)];
            setFromId(ids[(ids.indexOf(fromId) + 1) % ids.length] ?? null);
          }}>
            <AppText variant="caption" color={colors.primary}>
              Aportar desde: {accounts.find((a) => a.id === fromId)?.name ?? 'automático (primera cuenta distinta a la de la meta)'} (toca para cambiar)
            </AppText>
          </Pressable>
        )}
        <Card>
          <AppText variant="subtitle">Nueva meta</AppText>
          <Field label="Nombre (ej. Viaje, Fondo de emergencia)" value={name} onChangeText={setName} />
          <MoneyField label="Meta (COP)" value={target} onChange={setTarget} />
          <Field label="Fecha límite (AAAA-MM-DD, opcional)" value={due} onChangeText={setDue} placeholder="2027-06-30" />
          <Button label="Guardar meta" onPress={save} />
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}