import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText, Button, Card, Field, MoneyField, ScreenHeader } from '../src/components/ui';
import { useFocusData } from '../src/hooks/useFocusData';
import { addRecurring, deleteRecurring } from '../src/services/recurring';
import { getDb } from '../src/services/db';
import { applyDueRecurring, listAutoApplied, setRecurringAccount, setRecurringAuto, undoAutoApplied, type AutoApplied } from '../src/services/planning';
import { listAccounts, type Account } from '../src/services/repo';
import { suggestRecurring } from '../src/services/suggestions';
import type { RecurringCandidate } from '@finzen/core';
import { useTheme } from '../src/theme/ThemeProvider';
import { formatCOP, parseDigits } from '../src/utils/format';

interface Item { id: string; name: string; amount: number; day_of_month: number; auto_register: number; account_id: string | null }

async function loadAll(): Promise<{ items: Item[]; applied: AutoApplied[]; accounts: Account[]; suggestions: RecurringCandidate[] }> {
  await applyDueRecurring().catch(() => 0);
  const db = await getDb();
  const items = await db.getAllAsync<Item>(
    'SELECT id,name,amount,day_of_month,auto_register,account_id FROM recurring_expenses WHERE deleted_at IS NULL AND is_active=1 ORDER BY day_of_month',
  );
  return { items, applied: await listAutoApplied(), accounts: await listAccounts(), suggestions: await suggestRecurring().catch(() => [] as RecurringCandidate[]) };
}

export default function RecurringScreen() {
  const { colors } = useTheme();
  const [data, reload] = useFocusData(loadAll, { items: [] as Item[], applied: [] as AutoApplied[], accounts: [] as Account[], suggestions: [] as RecurringCandidate[] });
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [day, setDay] = useState('');
  const [auto, setAuto] = useState(false);
  const [accId, setAccId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const total = data.items.reduce((s, i) => s + i.amount, 0);

  const save = async () => {
    const v = parseDigits(amount);
    const d = Number.parseInt(day, 10);
    if (!name.trim() || !v || !d || d < 1 || d > 31) {
      Alert.alert('Datos inválidos', 'Pon un nombre, un monto mayor a 0 y un día del 1 al 31.');
      return;
    }
    setSaving(true);
    try {
      await addRecurring(name.trim(), v, d, null);
      if (auto || accId) {
        const db = await getDb();
        const row = await db.getFirstAsync<{ id: string }>('SELECT id FROM recurring_expenses WHERE deleted_at IS NULL ORDER BY created_at DESC LIMIT 1');
        if (row) {
          if (auto) await setRecurringAuto(row.id, true);
          if (accId) await setRecurringAccount(row.id, accId);
        }
      }
      setName(''); setAmount(''); setDay(''); setAuto(false); setAccId(null);
      reload();
    } finally { setSaving(false); }
  };

  const remove = (id: string, label: string) => {
    Alert.alert('Eliminar gasto fijo', `¿Eliminar "${label}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: async () => { await deleteRecurring(id); reload(); } },
    ]);
  };

  const undo = (a: AutoApplied) => {
    Alert.alert('Deshacer registro', `Se borrará el gasto "${a.name}" de este mes y se devolverá el saldo. No se volverá a registrar solo este mes.`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Deshacer', style: 'destructive', onPress: async () => {
        await undoAutoApplied(a);
        // Para que no se vuelva a registrar este mes, se apaga el automático de ese gasto.
        await setRecurringAuto(a.recurringId, false);
        reload();
      } },
    ]);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }} keyboardShouldPersistTaps="handled">
        <ScreenHeader title="Gastos Fijos" />
        <AppText color={colors.textSecondary}>
          Tus pagos recurrentes. Con "Registrar solo" activado, el gasto se anota automáticamente el día de cobro (una vez por mes) en tu cuenta por defecto.
        </AppText>

        <Card>
          <AppText variant="subtitle">Total comprometido al mes</AppText>
          <AppText variant="big" color={colors.primary}>{formatCOP(total)}</AppText>
        </Card>

        {data.applied.length > 0 && (
          <Card style={{ gap: 6 }}>
            <AppText variant="subtitle">Registrados solos este mes</AppText>
            {data.applied.map((a) => (
              <View key={a.txId} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <AppText variant="caption">{a.name} · {formatCOP(a.amount)}</AppText>
                <Pressable onPress={() => undo(a)}><AppText variant="caption" color={colors.danger}>Deshacer</AppText></Pressable>
              </View>
            ))}
          </Card>
        )}

        {data.suggestions.length > 0 && (
          <Card style={{ gap: 6 }}>
            <AppText variant="subtitle">Parecen gastos fijos</AppText>
            <AppText variant="caption" color={colors.textSecondary}>Los encontré repetidos cada mes en tus movimientos.</AppText>
            {data.suggestions.map((c) => (
              <View key={c.merchant} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <AppText variant="caption">{c.merchant} · {formatCOP(c.amount)} · día {c.day}</AppText>
                <Pressable onPress={async () => { await addRecurring(c.merchant, c.amount, c.day, null); reload(); }}>
                  <AppText variant="caption" color={colors.primary}>Agregar</AppText>
                </Pressable>
              </View>
            ))}
          </Card>
        )}

        {data.items.map((i) => (
          <Card key={i.id} style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View>
                <AppText>{i.name}</AppText>
                <AppText variant="caption" color={colors.textSecondary}>Se cobra el día {i.day_of_month} de cada mes</AppText>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 8 }}>
                <AppText color={colors.danger}>{formatCOP(i.amount)}</AppText>
                <Pressable onPress={() => remove(i.id, i.name)}><AppText variant="caption" color={colors.danger}>Eliminar</AppText></Pressable>
              </View>
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <AppText variant="caption" color={colors.textSecondary}>Registrar solo</AppText>
              <Switch value={i.auto_register === 1} onValueChange={async (v) => { await setRecurringAuto(i.id, v); reload(); }} />
            </View>
            {data.accounts.length > 0 && (
              <Pressable onPress={async () => {
                const ids: (string | null)[] = [null, ...data.accounts.map((a) => a.id)];
                const next = ids[(ids.indexOf(i.account_id) + 1) % ids.length] ?? null;
                await setRecurringAccount(i.id, next);
                reload();
              }}>
                <AppText variant="caption" color={colors.primary}>
                  Cuenta: {data.accounts.find((a) => a.id === i.account_id)?.name ?? 'por defecto'} (toca para cambiar)
                </AppText>
              </Pressable>
            )}
          </Card>
        ))}

        <Card>
          <AppText variant="subtitle">Agregar nuevo</AppText>
          <Field label="Nombre (ej. Netflix, Arriendo)" value={name} onChangeText={setName} />
          <MoneyField label="Monto mensual (COP)" value={amount} onChange={setAmount} />
          <Field label="Día de cobro (1-31)" value={day} onChangeText={setDay} placeholder="Ej. 15" keyboardType="numeric" />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <AppText variant="caption" color={colors.textSecondary}>Registrar solo el día de cobro</AppText>
            <Switch value={auto} onValueChange={setAuto} />
          </View>
          {data.accounts.length > 0 && (
            <Pressable onPress={() => {
              const ids: (string | null)[] = [null, ...data.accounts.map((a) => a.id)];
              setAccId(ids[(ids.indexOf(accId) + 1) % ids.length] ?? null);
            }}>
              <AppText variant="caption" color={colors.primary}>
                Cuenta: {data.accounts.find((a) => a.id === accId)?.name ?? 'por defecto'} (toca para cambiar)
              </AppText>
            </Pressable>
          )}
          <Button label="Guardar gasto fijo" disabled={saving} onPress={save} />
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}