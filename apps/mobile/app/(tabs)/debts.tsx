import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { rankDebts } from '@finzen/core';
import { ProgressBar } from '../../src/components/charts';
import { EmptyBlock } from '../../src/components/illustrations';
import {
  AppText, Button, Card, Divider, IconBadge, ListRow, Pill, Screen, SectionHeader, Segmented,
} from '../../src/components/ui';
import { useFocusData } from '../../src/hooks/useFocusData';
import {
  DEBT_KIND_LABEL, cardSummary, listDebts, listPlansOf, upcomingPayments, type Debt,
} from '../../src/services/debts';
import { daysUntil, listReceivables, summarizeReceivables, type Receivable } from '../../src/services/receivables';
import { ACCOUNT_KIND_LABEL, listAccounts, type Account } from '../../src/services/repo';
import { listPending } from '../../src/services/transactions';
import { useTheme } from '../../src/theme/ThemeProvider';
import { space } from '../../src/theme/tokens';
import { ACCOUNT_ICON } from '../../src/utils/categoryIcon';
import { formatCOP } from '../../src/utils/format';

interface Overview {
  debts: Debt[];
  usage: Record<string, { used: number; available: number; utilization: number; nextDue: string | null }>;
  planCount: Record<string, number>;
  upcoming: Awaited<ReturnType<typeof upcomingPayments>>;
  pending: number;
}
interface Hub extends Overview { accounts: Account[]; receivables: Receivable[] }

async function loadHub(): Promise<Hub> {
  const debts = await listDebts();
  const usage: Overview['usage'] = {};
  const planCount: Overview['planCount'] = {};
  for (const d of debts) {
    if (d.kind === 'credit_card') {
      const s = await cardSummary(d);
      usage[d.id] = { used: s.used, available: s.available, utilization: s.utilization, nextDue: s.nextDue };
      planCount[d.id] = (await listPlansOf(d.id)).filter((p) => p.status === 'active').length;
    }
  }
  return {
    debts, usage, planCount, upcoming: await upcomingPayments(4), pending: (await listPending()).length,
    accounts: await listAccounts(), receivables: await listReceivables(),
  };
}

type Tab = 'accounts' | 'debts' | 'owed';
const EMPTY_HUB: Hub = { debts: [], usage: {}, planCount: {}, upcoming: [], pending: 0, accounts: [], receivables: [] };

function SummaryStat({ label, value, color }: { label: string; value: string; color: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <AppText variant="caption" color={colors.textSecondary}>{label}</AppText>
      <AppText color={color} style={{ fontWeight: '700', fontSize: 16 }} numberOfLines={1} adjustsFontSizeToFit>{value}</AppText>
    </View>
  );
}

export default function AccountsHub() {
  const { colors } = useTheme();
  const router = useRouter();
  const go = (p: string) => router.push(p as never);
  const [o] = useFocusData<Hub>(loadHub, EMPTY_HUB);
  const [tab, setTab] = useState<Tab>('accounts');

  const cash = o.accounts.reduce((s, a) => s + a.balance, 0);
  const owe = o.debts.reduce((s, d) => s + (o.usage[d.id]?.used ?? d.balance), 0);
  const owed = summarizeReceivables(o.receivables);
  const openReceivables = o.receivables.filter((r) => r.amount > r.paid);

  const ranking = rankDebts(o.debts.map((d) => ({ id: d.id, balance: d.balance, monthlyRate: d.monthly_rate })), 'avalanche');
  const first = ranking[0] ? o.debts.find((d) => d.id === ranking[0]!.id) : null;

  return (
    <Screen edges={['top']}>
      <AppText variant="title" accessibilityRole="header">Cuentas</AppText>

      <Card variant="flat" style={{ flexDirection: 'row', gap: space.md }}>
        <SummaryStat label="En cuentas" value={formatCOP(cash)} color={colors.successText} />
        <SummaryStat label="Debes" value={formatCOP(owe)} color={colors.dangerText} />
        <SummaryStat label="Te deben" value={formatCOP(owed.total)} color={colors.primaryText} />
      </Card>

      <Segmented<Tab>
        options={[{ id: 'accounts', label: 'Cuentas' }, { id: 'debts', label: 'Deudas' }, { id: 'owed', label: 'Me deben' }]}
        value={tab}
        onChange={setTab}
      />

      {tab === 'accounts' ? (
        <>
          {o.accounts.length === 0 ? (
            <Card>
              <EmptyBlock art="cards" title="Aún no tienes cuentas" text="Crea una con el nombre de tu banco o billetera, por ejemplo Nu o Nequi." actionLabel="Agregar cuenta" onAction={() => go('/accounts')} />
            </Card>
          ) : (
            <Card style={{ gap: 0, paddingVertical: space.xs }}>
              {o.accounts.map((a, i) => (
                <React.Fragment key={a.id}>
                  {i > 0 ? <Divider /> : null}
                  <ListRow
                    title={a.name} subtitle={ACCOUNT_KIND_LABEL[a.kind]} icon={ACCOUNT_ICON[a.kind]}
                    right={formatCOP(a.balance)} rightColor={a.balance < 0 ? colors.dangerText : colors.successText}
                    onPress={() => go('/accounts')}
                  />
                </React.Fragment>
              ))}
            </Card>
          )}
          <Button label="Agregar o ajustar cuentas" icon="add" onPress={() => go('/accounts')} />
          <Button variant="ghost" label="Transferir entre mis cuentas" icon="swap-horizontal-outline" onPress={() => go('/transfer')} />
        </>
      ) : null}

      {tab === 'debts' ? (
        <>
          {o.pending > 0 ? (
            <Card onPress={() => go('/pending')} style={{ borderColor: colors.warning }}>
              <ListRow
                title={`${o.pending} ${o.pending === 1 ? 'compra' : 'compras'} a crédito por completar`}
                subtitle="Indica en cuántas cuotas fueron" icon="time-outline" tone="warning"
              />
            </Card>
          ) : null}

          {o.upcoming.length > 0 ? (
            <View style={{ gap: space.sm }}>
              <SectionHeader title="Próximos pagos" />
              <Card style={{ gap: 0, paddingVertical: space.xs }}>
                {o.upcoming.map((u, i) => (
                  <React.Fragment key={u.installmentId}>
                    {i > 0 ? <Divider /> : null}
                    <ListRow
                      title={`${u.debtName}${u.of ? ` (${u.number}/${u.of})` : ''}`} subtitle={`Vence ${u.dueDate}`}
                      icon="calendar-outline" right={formatCOP(u.total)}
                    />
                  </React.Fragment>
                ))}
              </Card>
            </View>
          ) : null}

          {first && o.debts.length > 1 ? (
            <Card variant="flat" style={{ gap: 2 }}>
              <AppText variant="overline" color={colors.primaryText} style={{ textTransform: 'uppercase' }}>Método avalancha</AppText>
              <AppText>Si tienes dinero extra, abona primero a <AppText style={{ fontWeight: '700' }} color={colors.primaryText}>{first.name}</AppText>.</AppText>
              <AppText variant="caption" color={colors.textSecondary}>Es la de mayor interés ({(first.monthly_rate * 100).toFixed(2)} % mensual).</AppText>
            </Card>
          ) : null}

          {o.debts.map((d) => {
            const u = o.usage[d.id];
            const level = u ? (u.utilization > 1 ? 'over' : u.utilization >= 0.8 ? 'warn' : 'ok') : 'ok';
            return (
              <Card key={d.id} onPress={() => router.push({ pathname: '/debt/[id]', params: { id: d.id } })} accessibilityLabel={`${d.name}, ${DEBT_KIND_LABEL[d.kind]}`} style={{ gap: space.sm }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                  <IconBadge name={d.kind === 'credit_card' ? 'card-outline' : d.kind === 'informal' ? 'people-outline' : 'receipt-outline'} tone="danger" />
                  <View style={{ flex: 1 }}>
                    <AppText style={{ fontWeight: '600' }} numberOfLines={1}>{d.name}</AppText>
                    <AppText variant="caption" color={colors.textSecondary} numberOfLines={1}>{DEBT_KIND_LABEL[d.kind]}</AppText>
                  </View>
                  <AppText color={colors.dangerText} style={{ fontWeight: '700' }}>{formatCOP(u ? u.used : d.balance)}</AppText>
                </View>
                {u && d.credit_limit ? (
                  <>
                    <ProgressBar ratio={u.utilization} level={level} />
                    <AppText variant="caption" color={colors.textSecondary}>
                      Disponible {formatCOP(u.available)} de {formatCOP(d.credit_limit)}
                      {o.planCount[d.id] ? ` · ${o.planCount[d.id]} compra(s) a cuotas` : ''}
                    </AppText>
                    {u.nextDue ? <Pill label={`Próximo pago ${u.nextDue}`} tone="neutral" /> : null}
                  </>
                ) : d.monthly_payment ? (
                  <AppText variant="caption" color={colors.textSecondary}>Cuota {formatCOP(d.monthly_payment)}{d.due_day ? ` · día ${d.due_day}` : ''}</AppText>
                ) : null}
                <Pressable
                  onPress={() => router.push({ pathname: '/debt-adjust', params: { id: d.id } } as never)}
                  accessibilityRole="button" accessibilityLabel={`Ajustar ${d.name}`}
                  style={{ alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' }}
                >
                  <AppText variant="label" color={colors.primaryText}>Ajustar saldo</AppText>
                </Pressable>
              </Card>
            );
          })}

          {o.debts.length === 0 ? (
            <Card><EmptyBlock art="check" title="Sin deudas registradas" text="Agrega tus tarjetas y créditos para ver cupos, cuotas y próximos pagos." /></Card>
          ) : null}
          <Button label="Agregar tarjeta o deuda" icon="add" onPress={() => go('/debt/new')} />
        </>
      ) : null}

      {tab === 'owed' ? (
        <>
          {openReceivables.length === 0 ? (
            <Card><EmptyBlock art="people" title="Nadie te debe plata" text="Cuando alguien te deba, anótalo aquí: quién, cuánto y cuándo te paga." actionLabel="Registrar lo que me deben" onAction={() => go('/receivables')} /></Card>
          ) : (
            <>
              <Card style={{ gap: 0, paddingVertical: space.xs }}>
                {openReceivables.map((r, i) => {
                  const n = r.due_date ? daysUntil(r.due_date) : null;
                  const late = n !== null && n < 0;
                  return (
                    <React.Fragment key={r.id}>
                      {i > 0 ? <Divider /> : null}
                      <ListRow
                        title={r.debtor}
                        subtitle={r.due_date ? (late ? `Venció hace ${-(n as number)} día${n === -1 ? '' : 's'}` : `Te paga el ${r.due_date}`) : (r.note ?? 'Sin fecha de pago')}
                        icon="person-outline" tone={late ? 'danger' : 'primary'}
                        right={formatCOP(r.amount - r.paid)} rightColor={colors.primaryText}
                        onPress={() => go('/receivables')}
                      />
                    </React.Fragment>
                  );
                })}
              </Card>
              <Button label="Registrar lo que me deben" icon="add" onPress={() => go('/receivables')} />
            </>
          )}
        </>
      ) : null}
    </Screen>
  );
}