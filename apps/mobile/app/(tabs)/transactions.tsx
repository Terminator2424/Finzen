import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { addMonthKey, monthKey } from '@finzen/core';
import { AppText, Card, Chip } from '../../src/components/ui';
import { useFocusData } from '../../src/hooks/useFocusData';
import { searchTransactions } from '../../src/services/insights';
import { cleanupCounts } from '../../src/services/maintenance';
import { deleteTransaction, listTransactions, monthTotals, type MonthTotals, type TxRow } from '../../src/services/transactions';
import { useTheme } from '../../src/theme/ThemeProvider';
import { formatCOP } from '../../src/utils/format';

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const label = (m: string) => `${MONTHS[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}`;
const PAY_LABEL: Record<string, string> = { cash: 'Efectivo', debit: 'Débito', credit: 'Tarjeta', bnpl: 'Cuotas', unknown: '' };
const withCount = (text: string, n: number) => (n > 0 ? `${text} · ${n}` : text);

export default function Transactions() {
  const { colors } = useTheme();
  const router = useRouter();
  const [month, setMonth] = useState(monthKey());
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<'all' | 'expense' | 'income'>('all');
  const filtering = query.trim().length > 0 || kind !== 'all';
  const [data, reload] = useFocusData<{ rows: TxRow[]; totals: MonthTotals }>(
    async () => ({ rows: filtering ? await searchTransactions({ text: query, ...(kind === 'all' ? {} : { type: kind }), limit: 200 }) : await listTransactions({ month }), totals: await monthTotals(month) }),
    { rows: [], totals: { income: 0, expense: 0, debtPayments: 0 } },
  );
  const [counts, reloadCounts] = useFocusData(cleanupCounts, { unassigned: 0, duplicates: 0, trash: 0 });
  // Al cambiar de mes se recarga (useFocusData solo recarga al enfocar).
  React.useEffect(reload, [month, query, kind, reload]);

  const canNext = month < monthKey();
  const balance = data.totals.income - data.totals.expense;

  const remove = (t: TxRow) =>
    Alert.alert('Eliminar transacción', `${t.merchant ?? 'Sin nombre'} · ${formatCOP(t.amount)}`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar', style: 'destructive',
        onPress: async () => {
          const ok = await deleteTransaction(t.id);
          if (!ok) Alert.alert('No se puede', 'Esta compra pertenece a un plan de cuotas. Elimina la deuda desde "Deudas".');
          reload(); reloadCounts();
        },
      },
    ]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 12, paddingBottom: 110 }}>
        <AppText variant="title">Movimientos</AppText>

        <TextInput
          value={query} onChangeText={setQuery} placeholder="Buscar por comercio, nota o categoría…" placeholderTextColor={colors.textSecondary}
          autoCorrect={false} returnKeyType="search"
          style={{ color: colors.text, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, backgroundColor: colors.surface }}
        />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Chip label="Todos" selected={kind === 'all'} onPress={() => setKind('all')} />
          <Chip label="Gastos" selected={kind === 'expense'} onPress={() => setKind('expense')} />
          <Chip label="Ingresos" selected={kind === 'income'} onPress={() => setKind('income')} />
        </View>
        {filtering && <AppText variant="caption" color={colors.textSecondary}>Buscando en todos los meses ({data.rows.length} resultado(s)).</AppText>}

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Pressable onPress={() => setMonth(addMonthKey(month, -1))} hitSlop={12} accessibilityLabel="Mes anterior">
            <Ionicons name="chevron-back" size={26} color={colors.primary} />
          </Pressable>
          <AppText variant="subtitle" style={{ textTransform: 'capitalize' }}>{label(month)}</AppText>
          <Pressable onPress={() => canNext && setMonth(addMonthKey(month, 1))} disabled={!canNext} hitSlop={12} accessibilityLabel="Mes siguiente" style={{ opacity: canNext ? 1 : 0.25 }}>
            <Ionicons name="chevron-forward" size={26} color={colors.primary} />
          </Pressable>
        </View>

        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Card style={{ flex: 1 }}>
            <AppText variant="caption" color={colors.textSecondary}>Ingresos</AppText>
            <AppText color={colors.success} style={{ fontWeight: '700' }}>{formatCOP(data.totals.income)}</AppText>
          </Card>
          <Card style={{ flex: 1 }}>
            <AppText variant="caption" color={colors.textSecondary}>Gastos</AppText>
            <AppText color={colors.danger} style={{ fontWeight: '700' }}>{formatCOP(data.totals.expense)}</AppText>
          </Card>
        </View>
        <AppText variant="caption" color={colors.textSecondary}>
          Balance del mes: {balance < 0 ? '-' : ''}{formatCOP(Math.abs(balance))}
          {data.totals.debtPayments > 0 ? ` · Pagos a deudas: ${formatCOP(data.totals.debtPayments)}` : ''}
        </AppText>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Chip label={withCount('Sin cuenta', counts.unassigned)} selected={counts.unassigned > 0} onPress={() => router.push('/unassigned')} />
          <Chip label={withCount('Duplicados', counts.duplicates)} selected={counts.duplicates > 0} onPress={() => router.push('/duplicates')} />
          <Chip label="Papelera" selected={false} onPress={() => router.push('/trash')} />
          <Chip label="Comparar meses" selected={false} onPress={() => router.push('/compare')} />
        </View>

        {data.rows.length === 0 && <AppText color={colors.textSecondary}>Sin movimientos en este mes.</AppText>}
        {data.rows.map((t) => (
          <Pressable
            key={t.id}
            onLongPress={() => remove(t)}
            onPress={() => router.push({ pathname: '/transaction/new', params: { id: t.id } })}
          >
            <Card style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flexShrink: 1 }}>
                <AppText>{t.merchant ?? t.category_name ?? 'Sin descripción'}</AppText>
                <AppText variant="caption" color={colors.textSecondary}>
                  {new Date(t.occurred_at).toLocaleDateString('es-CO')} · {t.category_name ?? 'Sin categoría'}{PAY_LABEL[t.payment_method] ? ` · ${PAY_LABEL[t.payment_method]}` : ''}
                </AppText>
              </View>
              <AppText color={t.type === 'income' ? colors.success : colors.danger}>
                {t.type === 'income' ? '+' : '-'}{formatCOP(t.amount)}
              </AppText>
            </Card>
          </Pressable>
        ))}
        <AppText variant="caption" color={colors.textSecondary}>Toca para editar · Mantén presionada para eliminar.</AppText>
      </ScrollView>

      <Pressable
        onPress={() => router.push('/transaction/new')}
        accessibilityLabel="Agregar movimiento"
        style={{
          position: 'absolute', right: 20, bottom: 24, width: 58, height: 58, borderRadius: 29, backgroundColor: colors.primary,
          alignItems: 'center', justifyContent: 'center', elevation: 4,
          shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 6, shadowOffset: { width: 0, height: 3 },
        }}
      >
        <Ionicons name="add" size={30} color={colors.onPrimary} />
      </Pressable>
    </SafeAreaView>
  );
}