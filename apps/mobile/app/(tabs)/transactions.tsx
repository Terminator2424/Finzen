import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { addMonthKey, monthKey } from '@finzen/core';
import { EmptyBlock } from '../../src/components/illustrations';
import { AppText, Card, Chip, Divider, ListRow, Screen, Segmented } from '../../src/components/ui';
import { useFocusData } from '../../src/hooks/useFocusData';
import { searchTransactions } from '../../src/services/insights';
import { cleanupCounts } from '../../src/services/maintenance';
import {
  deleteTransaction, isTransferCategory, listTransactions, monthTotals, type MonthTotals, type TxRow,
} from '../../src/services/transactions';
import { useTheme } from '../../src/theme/ThemeProvider';
import { radius, space } from '../../src/theme/tokens';
import { categoryIcon } from '../../src/utils/categoryIcon';
import { formatCOP } from '../../src/utils/format';

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const label = (m: string) => `${MONTHS[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}`;
const PAY_LABEL: Record<string, string> = { cash: 'Efectivo', debit: 'Débito', credit: 'Tarjeta', bnpl: 'Cuotas', unknown: '' };
const withCount = (text: string, n: number) => (n > 0 ? `${text} · ${n}` : text);

const startOfDay = (t: number) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
function dayLabel(t: number): string {
  const diff = Math.round((startOfDay(Date.now()) - startOfDay(t)) / 86_400_000);
  if (diff === 0) return 'Hoy';
  if (diff === 1) return 'Ayer';
  const d = new Date(t);
  return `${d.getDate()} de ${MONTHS[d.getMonth()]}`;
}

interface Group { key: number; label: string; net: number; items: TxRow[] }
function groupByDay(rows: TxRow[]): Group[] {
  const out: Group[] = [];
  for (const t of rows) {
    const k = startOfDay(t.occurred_at);
    let g = out[out.length - 1];
    if (!g || g.key !== k) { g = { key: k, label: dayLabel(t.occurred_at), net: 0, items: [] }; out.push(g); }
    g.items.push(t);
    if (!isTransferCategory(t.category_id)) g.net += t.type === 'income' ? t.amount : -t.amount;
  }
  return out;
}

type Kind = 'all' | 'expense' | 'income';

export default function Transactions() {
  const { colors } = useTheme();
  const router = useRouter();
  const [month, setMonth] = useState(monthKey());
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<Kind>('all');
  const filtering = query.trim().length > 0 || kind !== 'all';
  const [data, reload] = useFocusData<{ rows: TxRow[]; totals: MonthTotals }>(
    async () => ({
      rows: filtering
        ? await searchTransactions({ text: query, ...(kind === 'all' ? {} : { type: kind }), limit: 200 })
        : await listTransactions({ month }),
      totals: await monthTotals(month),
    }),
    { rows: [], totals: { income: 0, expense: 0, debtPayments: 0 } },
  );
  const [counts, reloadCounts] = useFocusData(cleanupCounts, { unassigned: 0, duplicates: 0, trash: 0 });
  React.useEffect(() => { reload(); }, [month, query, kind, reload]);

  const canNext = month < monthKey();
  const balance = data.totals.income - data.totals.expense;
  const groups = groupByDay(data.rows);

  const remove = (t: TxRow) =>
    Alert.alert('Eliminar movimiento', `${t.merchant ?? 'Sin nombre'} · ${formatCOP(t.amount)}`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar', style: 'destructive',
        onPress: async () => {
          const ok = await deleteTransaction(t.id);
          if (!ok) Alert.alert('No se puede', 'Esta compra pertenece a un plan de cuotas. Elimina la deuda desde "Cuentas".');
          reload(); reloadCounts();
        },
      },
    ]);

  const nav = (disabled: boolean, name: 'chevron-back' | 'chevron-forward', text: string, onPress: () => void) => (
    <Pressable
      onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={text}
      style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.25 : 1 }}
    >
      <Ionicons name={name} size={24} color={colors.primaryText} />
    </Pressable>
  );

  return (
    <Screen edges={['top']}>
      <AppText variant="title" accessibilityRole="header">Movimientos</AppText>

      <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surfaceAlt, borderRadius: radius.md, paddingHorizontal: space.md, minHeight: 48, gap: space.sm }}>
        <Ionicons name="search-outline" size={20} color={colors.textSecondary} />
        <TextInput
          value={query} onChangeText={setQuery} placeholder="Buscar por comercio, nota o categoría" placeholderTextColor={colors.textSecondary}
          autoCorrect={false} returnKeyType="search" accessibilityLabel="Buscar movimientos"
          style={{ flex: 1, color: colors.text, fontSize: 16, paddingVertical: 8 }}
        />
        {query.length > 0 ? (
          <Pressable onPress={() => setQuery('')} accessibilityRole="button" accessibilityLabel="Borrar búsqueda" style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="close-circle" size={20} color={colors.textSecondary} />
          </Pressable>
        ) : null}
      </View>

      <Segmented<Kind>
        options={[{ id: 'all', label: 'Todos' }, { id: 'expense', label: 'Gastos' }, { id: 'income', label: 'Ingresos' }]}
        value={kind} onChange={setKind}
      />

      {filtering ? (
        <AppText variant="caption" color={colors.textSecondary}>Buscando en todos los meses · {data.rows.length} resultado(s)</AppText>
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          {nav(false, 'chevron-back', 'Mes anterior', () => setMonth(addMonthKey(month, -1)))}
          <AppText variant="subtitle" style={{ textTransform: 'capitalize' }}>{label(month)}</AppText>
          {nav(!canNext, 'chevron-forward', 'Mes siguiente', () => canNext && setMonth(addMonthKey(month, 1)))}
        </View>
      )}

      <Card variant="flat" style={{ flexDirection: 'row', gap: space.md }}>
        <View style={{ flex: 1, gap: 2 }}>
          <AppText variant="caption" color={colors.textSecondary}>Ingresos</AppText>
          <AppText color={colors.successText} style={{ fontWeight: '700' }} numberOfLines={1} adjustsFontSizeToFit>{formatCOP(data.totals.income)}</AppText>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <AppText variant="caption" color={colors.textSecondary}>Gastos</AppText>
          <AppText color={colors.dangerText} style={{ fontWeight: '700' }} numberOfLines={1} adjustsFontSizeToFit>{formatCOP(data.totals.expense)}</AppText>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <AppText variant="caption" color={colors.textSecondary}>Balance</AppText>
          <AppText color={balance < 0 ? colors.dangerText : colors.text} style={{ fontWeight: '700' }} numberOfLines={1} adjustsFontSizeToFit>
            {balance < 0 ? '-' : ''}{formatCOP(Math.abs(balance))}
          </AppText>
        </View>
      </Card>
      {data.totals.debtPayments > 0 ? (
        <AppText variant="caption" color={colors.textSecondary}>Pagos a deudas este mes: {formatCOP(data.totals.debtPayments)}</AppText>
      ) : null}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -space.xl }} contentContainerStyle={{ gap: space.sm, paddingHorizontal: space.xl }}>
        <Chip label={withCount('Sin cuenta', counts.unassigned)} selected={counts.unassigned > 0} onPress={() => router.push('/unassigned')} />
        <Chip label={withCount('Duplicados', counts.duplicates)} selected={counts.duplicates > 0} onPress={() => router.push('/duplicates')} />
        <Chip label="Papelera" selected={false} onPress={() => router.push('/trash')} />
        <Chip label="Comparar meses" selected={false} onPress={() => router.push('/compare')} />
      </ScrollView>

      {groups.length === 0 ? (
        <Card>
          <EmptyBlock
            art="list"
            title={filtering ? 'Sin resultados' : 'Sin movimientos en este mes'}
            text={filtering ? 'Prueba con otra palabra o cambia el filtro.' : 'Agrega uno o cambia de mes.'}
            actionLabel={filtering ? undefined : 'Agregar movimiento'}
            onAction={filtering ? undefined : () => router.push('/transaction/new')}
          />
        </Card>
      ) : null}

      {groups.map((g) => (
        <View key={g.key} style={{ gap: space.sm }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingHorizontal: space.xs }}>
            <AppText variant="label" color={colors.textSecondary}>{g.label}</AppText>
            <AppText variant="caption" color={g.net < 0 ? colors.dangerText : colors.successText}>{g.net < 0 ? '-' : '+'}{formatCOP(Math.abs(g.net))}</AppText>
          </View>
          <Card style={{ gap: 0, paddingVertical: space.xs }}>
            {g.items.map((t, i) => (
              <React.Fragment key={t.id}>
                {i > 0 ? <Divider /> : null}
                <Pressable
                  onLongPress={() => remove(t)}
                  onPress={() => router.push({ pathname: '/transaction/new', params: { id: t.id } })}
                  accessibilityRole="button"
                  accessibilityHint="Toca para editar. Mantén presionado para eliminar."
                  style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
                >
                  <ListRow
                    title={t.merchant ?? t.category_name ?? 'Sin descripción'}
                    subtitle={`${t.category_name ?? 'Sin categoría'}${PAY_LABEL[t.payment_method] ? ` · ${PAY_LABEL[t.payment_method]}` : ''}`}
                    icon={categoryIcon(t.category_id, t.type)}
                    tone={t.type === 'income' ? 'success' : 'primary'}
                    right={`${t.type === 'income' ? '+' : '-'}${formatCOP(t.amount)}`}
                    rightColor={t.type === 'income' ? colors.successText : colors.dangerText}
                  />
                </Pressable>
              </React.Fragment>
            ))}
          </Card>
        </View>
      ))}

      {groups.length > 0 ? <AppText variant="caption" color={colors.textSecondary}>Toca para editar · Mantén presionado para eliminar.</AppText> : null}
    </Screen>
  );
}