import { applyDueRecurring } from '../../src/services/planning';
import React from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { budgetStatus, monthKey } from '@finzen/core';
import { DonutChart, LineChart, ProgressBar } from '../../src/components/charts';
import { EmptyBlock } from '../../src/components/illustrations';
import {
  AppText, Card, Divider, IconBadge, InfoRow, ListRow, Pill, Screen, SectionHeader, type IconName, type Tone,
} from '../../src/components/ui';
import { useFocusData } from '../../src/hooks/useFocusData';
import { getDailyNow, type DailyView } from '../../src/services/analytics';
import { listAccounts, listSnapshots, recordSnapshot, type Account, type NetWorth, type Snapshot } from '../../src/services/repo';
import {
  listBudgetLines, listPending, listTransactions, monthTotals, spendingByCategory,
  type BudgetLine, type CategorySpend, type MonthTotals, type TxRow,
} from '../../src/services/transactions';
import { listDrafts } from '../../src/services/notifications';
import { getTotalRecurring } from '../../src/services/recurring';
import { upcomingPayments, type UpcomingPayment } from '../../src/services/debts';
import { countUnassigned } from '../../src/services/accountsCheck';
import { listRecentAuto, undoAuto, type AutoTx } from '../../src/services/autoLog';
import { listReceivables, summarizeReceivables } from '../../src/services/receivables';
import { useTheme } from '../../src/theme/ThemeProvider';
import { radius, space } from '../../src/theme/tokens';
import { ACCOUNT_ICON, categoryIcon } from '../../src/utils/categoryIcon';
import { formatCOP } from '../../src/utils/format';

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

interface Dash {
  nw: NetWorth; snaps: Snapshot[]; totals: MonthTotals; spend: CategorySpend[];
  budgets: BudgetLine[]; recent: TxRow[]; pending: number; drafts: number; upcoming: UpcomingPayment[];
  recurringTotal: number;
  owed: { total: number; people: number; overdue: number };
  unassigned: number;
  recentAuto: AutoTx[];
  accounts: Account[];
  daily: DailyView | null;
}
const EMPTY: Dash = {
  nw: { assets: 0, liabilities: 0, net: 0 }, snaps: [], totals: { income: 0, expense: 0, debtPayments: 0 },
  spend: [], budgets: [], recent: [], pending: 0, drafts: 0, upcoming: [], recurringTotal: 0,
  owed: { total: 0, people: 0, overdue: 0 }, unassigned: 0, recentAuto: [], accounts: [], daily: null,
};

async function load(): Promise<Dash> {
  const m = monthKey();
  await applyDueRecurring().catch(() => {});
  const nw = await recordSnapshot();
  return {
    nw, snaps: await listSnapshots(6), totals: await monthTotals(m), spend: await spendingByCategory(m),
    budgets: await listBudgetLines(m), recent: await listTransactions({ limit: 8 }),
    pending: (await listPending()).length,
    drafts: (await listDrafts()).length,
    upcoming: await upcomingPayments(3),
    recurringTotal: await getTotalRecurring(),
    owed: summarizeReceivables(await listReceivables()),
    unassigned: await countUnassigned(),
    recentAuto: await listRecentAuto(Date.now() - 12 * 3_600_000, 3),
    accounts: await listAccounts(),
    daily: await getDailyNow().catch(() => null),
  };
}

const QUICK: { label: string; icon: IconName; path: string }[] = [
  { label: 'Transferir', icon: 'swap-horizontal-outline', path: '/transfer' },
  { label: 'Escanear', icon: 'scan-outline', path: '/scan' },
  { label: 'Me deben', icon: 'people-outline', path: '/receivables' },
  { label: 'Presupuestos', icon: 'options-outline', path: '/budgets' },
];

function HeaderIcon({ name, label, onPress }: { name: IconName; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress} accessibilityRole="button" accessibilityLabel={label}
      style={({ pressed }) => ({ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}
    >
      <Ionicons name={name} size={24} color={colors.primaryText} />
    </Pressable>
  );
}

function HeroStat({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <AppText variant="caption" color={colors.onPrimary} style={{ opacity: 0.85 }}>{label}</AppText>
      <AppText color={colors.onPrimary} style={{ fontWeight: '700' }} numberOfLines={1} adjustsFontSizeToFit>{value}</AppText>
    </View>
  );
}

function Stat({ label, value, color, icon }: { label: string; value: string; color: string; icon: IconName }) {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, gap: 2, paddingHorizontal: space.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Ionicons name={icon} size={14} color={color} />
        <AppText variant="caption" color={colors.textSecondary}>{label}</AppText>
      </View>
      <AppText color={color} style={{ fontWeight: '700', fontSize: 18 }} numberOfLines={1} adjustsFontSizeToFit>{value}</AppText>
    </View>
  );
}

export default function Dashboard() {
  const { colors } = useTheme();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const [d, reload] = useFocusData(load, EMPTY);
  const go = (p: string) => router.push(p as never);

  const prev = d.snaps.length >= 2 ? d.snaps[d.snaps.length - 2]! : null;
  const delta = prev ? d.nw.net - prev.net : null;
  const now = new Date();
  const monthName = `${MONTHS[now.getMonth()]} ${now.getFullYear()}`;
  const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

  const pend: { key: string; icon: IconName; tone: Tone; title: string; sub: string; path: string }[] = [];
  if (d.drafts > 0) pend.push({ key: 'drafts', icon: 'mail-unread-outline', tone: 'primary', title: `${d.drafts} ${plural(d.drafts, 'notificación', 'notificaciones')} por revisar`, sub: 'El lector no las entendió', path: '/drafts' });
  if (d.pending > 0) pend.push({ key: 'pending', icon: 'time-outline', tone: 'warning', title: `${d.pending} ${plural(d.pending, 'compra', 'compras')} a crédito por completar`, sub: 'Indica en cuántas cuotas fueron', path: '/pending' });
  if (d.unassigned > 0) pend.push({ key: 'unassigned', icon: 'alert-circle-outline', tone: 'warning', title: `${d.unassigned} ${plural(d.unassigned, 'movimiento', 'movimientos')} sin cuenta`, sub: 'No mueven tus saldos hasta asignarlos', path: '/unassigned' });

  const commit: { key: string; icon: IconName; tone: Tone; title: string; sub?: string; right: string; color?: string; path: string }[] = [];
  for (const u of d.upcoming) {
    commit.push({ key: u.installmentId, icon: 'calendar-outline', tone: 'primary', title: u.debtName, sub: `Vence ${u.dueDate}${u.of ? ` · cuota ${u.number}/${u.of}` : ''}`, right: formatCOP(u.total), path: '/debts' });
  }
  if (d.recurringTotal > 0) commit.push({ key: 'fixed', icon: 'repeat-outline', tone: 'neutral', title: 'Gastos fijos del mes', sub: 'Arriendo, servicios, suscripciones', right: formatCOP(d.recurringTotal), color: colors.warningText, path: '/recurring' });
  if (d.owed.total > 0) commit.push({ key: 'owed', icon: 'people-outline', tone: d.owed.overdue > 0 ? 'danger' : 'success', title: 'Me deben', sub: `${d.owed.people} ${plural(d.owed.people, 'persona', 'personas')}${d.owed.overdue > 0 ? ` · ${d.owed.overdue} vencida${d.owed.overdue === 1 ? '' : 's'}` : ' · todo al día'}`, right: formatCOP(d.owed.total), color: colors.successText, path: '/receivables' });

  const dl = d.daily;
  const dailyTone: Tone = dl ? (dl.allowance.status === 'ok' ? 'success' : dl.allowance.status === 'tight' ? 'warning' : 'danger') : 'neutral';
  const dailyColor = dailyTone === 'success' ? colors.successText : dailyTone === 'warning' ? colors.warningText : colors.dangerText;
  const dailyRatio = dl && dl.allowance.perDay > 0 ? dl.spentToday / dl.allowance.perDay : 0;

  return (
    <Screen edges={['top']}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View>
          <AppText variant="overline" color={colors.textSecondary} style={{ textTransform: 'uppercase' }}>{monthName}</AppText>
          <AppText variant="title" accessibilityRole="header">Inicio</AppText>
        </View>
        <View style={{ flexDirection: 'row' }}>
          <HeaderIcon name="sparkles-outline" label="Asistente" onPress={() => go('/assistant')} />
          <HeaderIcon name="settings-outline" label="Ajustes" onPress={() => go('/settings')} />
        </View>
      </View>

      <Card variant="hero" style={{ gap: space.xs }}>
        <AppText variant="label" color={colors.onPrimary} style={{ opacity: 0.9 }}>Patrimonio neto</AppText>
        <AppText variant="big" color={colors.onPrimary} numberOfLines={1} adjustsFontSizeToFit>{formatCOP(d.nw.net)}</AppText>
        {delta !== null ? (
          <AppText variant="caption" color={colors.onPrimary} style={{ opacity: 0.9 }}>
            {delta >= 0 ? '▲' : '▼'} {formatCOP(Math.abs(delta))} frente al mes anterior
          </AppText>
        ) : null}
        <View style={{ flexDirection: 'row', gap: space.lg, marginTop: space.md }}>
          <HeroStat label="Activos" value={formatCOP(d.nw.assets)} />
          <HeroStat label="Pasivos" value={formatCOP(d.nw.liabilities)} />
        </View>
      </Card>

      <Card style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: space.lg, gap: 0 }}>
        <Stat label="Ingresos del mes" value={formatCOP(d.totals.income)} color={colors.successText} icon="arrow-down-outline" />
        <View style={{ width: StyleSheet.hairlineWidth, alignSelf: 'stretch', backgroundColor: colors.border }} />
        <Stat label="Gastos del mes" value={formatCOP(d.totals.expense)} color={colors.dangerText} icon="arrow-up-outline" />
      </Card>

      {pend.length > 0 ? (
        <View style={{ gap: space.sm }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            <AppText variant="subtitle" accessibilityRole="header">Pendientes</AppText>
            <Pill label={String(pend.length)} tone="warning" />
          </View>
          <Card style={{ gap: 0, paddingVertical: space.xs }}>
            {pend.map((p, i) => (
              <React.Fragment key={p.key}>
                {i > 0 ? <Divider /> : null}
                <ListRow title={p.title} subtitle={p.sub} icon={p.icon} tone={p.tone} onPress={() => go(p.path)} />
              </React.Fragment>
            ))}
          </Card>
        </View>
      ) : null}

      {d.recentAuto.length > 0 ? (
        <View style={{ gap: space.sm }}>
          <SectionHeader title="Registrado por FinZen" />
          <Card style={{ gap: 0, paddingVertical: space.xs }}>
            {d.recentAuto.map((t, i) => (
              <React.Fragment key={t.id}>
                {i > 0 ? <Divider /> : null}
                <ListRow
                  title={`${t.type === 'income' ? '+' : '-'}${formatCOP(t.amount)}${t.merchant ? ` · ${t.merchant}` : ''}`}
                  subtitle={t.account ?? undefined}
                  icon={t.type === 'income' ? 'arrow-down-outline' : 'arrow-up-outline'}
                  tone={t.type === 'income' ? 'success' : 'danger'}
                  right={
                    <Pressable
                      accessibilityRole="button" accessibilityLabel="Deshacer registro"
                      style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: space.sm }}
                      onPress={async () => {
                        const ok = await undoAuto(t.id).catch(() => false);
                        if (!ok) Alert.alert('No se pudo deshacer', 'Bórralo desde Movimientos.');
                        reload();
                      }}
                    >
                      <AppText variant="label" color={colors.primaryText}>Deshacer</AppText>
                    </Pressable>
                  }
                />
              </React.Fragment>
            ))}
          </Card>
        </View>
      ) : null}

      <View style={{ gap: space.sm }}>
        <SectionHeader title="Mis cuentas" actionLabel="Ver todas" onAction={() => go('/debts')} />
        <ScrollView
          horizontal showsHorizontalScrollIndicator={false}
          style={{ marginHorizontal: -space.xl }}
          contentContainerStyle={{ gap: space.md, paddingHorizontal: space.xl }}
        >
          {d.accounts.map((a) => (
            <Card key={a.id} onPress={() => go('/accounts')} accessibilityLabel={`${a.name}, ${formatCOP(a.balance)}`} style={{ width: 156, gap: space.sm }}>
              <IconBadge name={ACCOUNT_ICON[a.kind]} size={36} />
              <AppText numberOfLines={1} style={{ fontWeight: '600' }}>{a.name}</AppText>
              <AppText color={a.balance < 0 ? colors.dangerText : colors.text} style={{ fontWeight: '700', fontSize: 17 }} numberOfLines={1} adjustsFontSizeToFit>{formatCOP(a.balance)}</AppText>
            </Card>
          ))}
          <Pressable
            onPress={() => go('/accounts')} accessibilityRole="button" accessibilityLabel="Agregar cuenta"
            style={{ width: 132, minHeight: 124, borderRadius: radius.lg, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.primary, alignItems: 'center', justifyContent: 'center', gap: 6, padding: space.lg }}
          >
            <Ionicons name="add-circle-outline" size={28} color={colors.primaryText} />
            <AppText variant="label" color={colors.primaryText} style={{ textAlign: 'center' }}>Agregar cuenta</AppText>
          </Pressable>
        </ScrollView>
      </View>

      <View style={{ flexDirection: 'row', gap: space.md }}>
        {QUICK.map((q) => (
          <Pressable
            key={q.label} onPress={() => go(q.path)} accessibilityRole="button" accessibilityLabel={q.label}
            style={({ pressed }) => ({ flex: 1, alignItems: 'center', gap: 6, minHeight: 44, opacity: pressed ? 0.7 : 1 })}
          >
            <IconBadge name={q.icon} size={48} />
            <AppText variant="caption" style={{ textAlign: 'center' }} numberOfLines={1}>{q.label}</AppText>
          </Pressable>
        ))}
      </View>

      {dl ? (
        <Card onPress={() => go('/daily')} accessibilityLabel="Cuánto puedes gastar hoy" style={{ gap: space.sm }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <AppText variant="label" color={colors.textSecondary}>Puedes gastar hoy</AppText>
            <Pill label={dl.allowance.status === 'ok' ? 'Vas bien' : dl.allowance.status === 'tight' ? 'Poco margen' : 'Te pasaste'} tone={dailyTone} />
          </View>
          <AppText variant="big" color={dailyColor} numberOfLines={1} adjustsFontSizeToFit>{formatCOP(Math.max(0, dl.allowance.leftToday))}</AppText>
          <ProgressBar ratio={dailyRatio} level={dailyRatio > 1 ? 'over' : dailyRatio >= 0.8 ? 'warn' : 'ok'} />
          <AppText variant="caption" color={colors.textSecondary}>Tu cupo diario es {formatCOP(dl.allowance.perDay)} y hoy llevas {formatCOP(dl.spentToday)}.</AppText>
        </Card>
      ) : null}

      {commit.length > 0 ? (
        <View style={{ gap: space.sm }}>
          <SectionHeader title="Compromisos" />
          <Card style={{ gap: 0, paddingVertical: space.xs }}>
            {commit.map((c, i) => (
              <React.Fragment key={c.key}>
                {i > 0 ? <Divider /> : null}
                <ListRow title={c.title} subtitle={c.sub} icon={c.icon} tone={c.tone} right={c.right} rightColor={c.color} onPress={() => go(c.path)} />
              </React.Fragment>
            ))}
          </Card>
        </View>
      ) : null}

      <View style={{ gap: space.sm }}>
        <SectionHeader title="Gastos por categoría" />
        <Card>
          <DonutChart data={d.spend.map((s) => ({ label: s.name, value: s.total }))} />
        </Card>
      </View>

      <View style={{ gap: space.sm }}>
        <SectionHeader title="Evolución del patrimonio" />
        <Card>
          <LineChart points={d.snaps.map((s) => ({ label: s.month, value: s.net }))} width={Math.max(240, width - 40 - 34)} />
        </Card>
      </View>

      <View style={{ gap: space.sm }}>
        <SectionHeader title="Presupuestos" actionLabel="Configurar" onAction={() => go('/budgets')} />
        <Card style={{ gap: space.md }}>
          {d.budgets.length === 0 ? (
            <EmptyBlock art="chart" title="Aún no tienes presupuestos" text="Define cuánto quieres gastar por categoría y te aviso al acercarte al límite." actionLabel="Crear presupuesto" onAction={() => go('/budgets')} />
          ) : null}
          {d.budgets.map((b) => {
            const s = budgetStatus(b.spent, b.amount, b.threshold);
            return (
              <View key={b.categoryId} style={{ gap: 6 }}>
                <InfoRow label={b.name} value={`${formatCOP(b.spent)} / ${formatCOP(b.amount)}`} color={s.level === 'over' ? colors.dangerText : s.level === 'warn' ? colors.warningText : undefined} />
                <ProgressBar ratio={s.ratio} level={s.level} />
                {s.level !== 'ok' ? (
                  <AppText variant="caption" color={s.level === 'over' ? colors.dangerText : colors.warningText}>
                    {s.level === 'over' ? `Te pasaste por ${formatCOP(-s.remaining)}` : `Llevas el ${Math.round(s.ratio * 100)} % del presupuesto`}
                  </AppText>
                ) : null}
              </View>
            );
          })}
        </Card>
      </View>

      <View style={{ gap: space.sm }}>
        <SectionHeader title="Últimos movimientos" actionLabel="Ver todos" onAction={() => go('/transactions')} />
        <Card style={{ gap: 0, paddingVertical: space.xs }}>
          {d.recent.length === 0 ? (
            <EmptyBlock art="list" title="Aún no hay movimientos" text="Agrega el primero o deja que FinZen lea tus notificaciones." actionLabel="Agregar movimiento" onAction={() => go('/transaction/new')} />
          ) : null}
          {d.recent.map((t, i) => (
            <React.Fragment key={t.id}>
              {i > 0 ? <Divider /> : null}
              <ListRow
                title={t.merchant ?? t.category_name ?? 'Sin descripción'}
                subtitle={`${new Date(t.occurred_at).toLocaleDateString('es-CO')} · ${t.category_name ?? 'Sin categoría'}`}
                icon={categoryIcon(t.category_id, t.type)}
                tone={t.type === 'income' ? 'success' : 'primary'}
                right={`${t.type === 'income' ? '+' : '-'}${formatCOP(t.amount)}`}
                rightColor={t.type === 'income' ? colors.successText : colors.dangerText}
              />
            </React.Fragment>
          ))}
        </Card>
      </View>
    </Screen>
  );
}