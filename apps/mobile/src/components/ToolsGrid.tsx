import React, { useState } from 'react';
import { Pressable, TextInput, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { EmptyBlock } from './illustrations';
import { AppText, Card, IconBadge, Screen, ScreenHeader, SectionHeader, type IconName } from './ui';
import { useTheme } from '../theme/ThemeProvider';
import { radius, space } from '../theme/tokens';

interface Tool { title: string; desc: string; path: string; icon: IconName }
interface Group { name: string; tools: Tool[] }

const GROUPS: Group[] = [
  {
    name: 'Cómo voy',
    tools: [
      { title: 'Resumen del mes', desc: 'Qué ahorraste y dónde gastaste', path: '/summary', icon: 'document-text-outline' },
      { title: 'Cómo va el mes', desc: 'Proyección de gasto a fin de mes', path: '/forecast', icon: 'speedometer-outline' },
      { title: 'Salud financiera', desc: 'Puntaje de ahorro, fondo y deudas', path: '/health', icon: 'heart-outline' },
      { title: 'Regla 50/30/20', desc: 'Necesidades, gustos y ahorro', path: '/rule', icon: 'pie-chart-outline' },
      { title: 'Resumen del año', desc: 'Mes a mes, mejor y peor mes', path: '/year', icon: 'calendar-outline' },
      { title: 'Este mes vs el anterior', desc: 'Compara categorías y gastos raros', path: '/compare', icon: 'git-compare-outline' },
      { title: 'Qué días gastas más', desc: 'Patrón por día de la semana', path: '/weekday', icon: 'bar-chart-outline' },
      { title: 'Dónde más gastas', desc: 'Tus comercios principales', path: '/merchants', icon: 'storefront-outline' },
      { title: 'Gastos hormiga', desc: 'Compras pequeñas que suman', path: '/ants', icon: 'bug-outline' },
      { title: 'Costo anual de fijos', desc: 'Cuánto pesan en el año', path: '/fixedcost', icon: 'repeat-outline' },
      { title: 'Flujo de caja', desc: 'Tu saldo a 30 y 60 días', path: '/cashflow', icon: 'trending-up-outline' },
    ],
  },
  {
    name: 'Planear',
    tools: [
      { title: '¿Cuánto gasto hoy?', desc: 'Tu cupo diario según presupuestos', path: '/daily', icon: 'today-outline' },
      { title: 'Agenda de pagos', desc: 'Próximos 60 días por semana', path: '/agenda', icon: 'list-outline' },
      { title: 'Presupuestos', desc: 'Cuánto gastar por categoría', path: '/budgets', icon: 'options-outline' },
      { title: 'Presupuestos sugeridos', desc: 'Calculados con tu gasto real', path: '/budget-suggest', icon: 'sparkles-outline' },
      { title: 'Presupuesto del mes', desc: 'Ajuste y arrastre del sobrante', path: '/budget-month', icon: 'calendar-number-outline' },
      { title: 'Metas de ahorro', desc: 'Cuánto apartar para llegar', path: '/goals', icon: 'flag-outline' },
      { title: 'Reto de 52 semanas', desc: 'Ahorra un poco más cada semana', path: '/challenge', icon: 'trophy-outline' },
      { title: 'Fondo de emergencia', desc: 'Tu meta y cuándo llegas', path: '/emergency', icon: 'shield-checkmark-outline' },
      { title: 'Gastos fijos', desc: 'Automáticos y suscripciones', path: '/recurring', icon: 'albums-outline' },
      { title: 'Ingresos fijos', desc: 'Sueldo y otros que se repiten', path: '/income', icon: 'cash-outline' },
      { title: 'Lista de deseos', desc: 'Cuándo puedes comprar cada cosa', path: '/wishlist', icon: 'gift-outline' },
    ],
  },
  {
    name: 'Calculadoras',
    tools: [
      { title: 'Ahorro', desc: 'Cuánto tendrás y cuándo llegas', path: '/calc', icon: 'calculator-outline' },
      { title: 'Simulador de crédito', desc: 'Cuota, intereses y abono extra', path: '/loan', icon: 'business-outline' },
      { title: 'Sueldo neto', desc: 'Salud, pensión, prima y cesantías', path: '/payroll', icon: 'briefcase-outline' },
      { title: 'Dividir una cuenta', desc: 'Entre amigos, con propina', path: '/split', icon: 'people-outline' },
    ],
  },
  {
    name: 'Decidir',
    tools: [
      { title: '¿Puedo comprarlo?', desc: 'De contado o a cuotas', path: '/afford', icon: 'help-circle-outline' },
      { title: 'Avalancha vs. bola de nieve', desc: 'Paga tus deudas más rápido', path: '/payoff', icon: 'snow-outline' },
    ],
  },
  {
    name: 'Gestionar',
    tools: [
      { title: 'Cuentas y activos', desc: 'Saldos y ajustes', path: '/accounts', icon: 'wallet-outline' },
      { title: 'Transferir', desc: 'Entre tus propias cuentas', path: '/transfer', icon: 'swap-horizontal-outline' },
      { title: 'Me deben', desc: 'Cobros pendientes', path: '/receivables', icon: 'people-circle-outline' },
      { title: 'Escanear recibo', desc: 'Lee el total con la cámara', path: '/scan', icon: 'scan-outline' },
      { title: 'Mis categorías', desc: 'Crea y edita las tuyas', path: '/categories', icon: 'pricetags-outline' },
      { title: 'Reglas de categoría', desc: 'Si el comercio contiene...', path: '/rules', icon: 'funnel-outline' },
    ],
  },
];

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function ToolsGrid({ showBack }: { showBack?: boolean }) {
  const { colors } = useTheme();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const [q, setQ] = useState('');
  const tileW = Math.floor((width - space.xl * 2 - space.md) / 2);
  const needle = norm(q.trim());

  const groups = GROUPS
    .map((g) => ({ ...g, tools: g.tools.filter((t) => !needle || norm(`${t.title} ${t.desc}`).includes(needle)) }))
    .filter((g) => g.tools.length > 0);

  return (
    <Screen edges={showBack ? undefined : ['top']}>
      {showBack ? <ScreenHeader title="Herramientas" /> : <AppText variant="title" accessibilityRole="header">Herramientas</AppText>}

      <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surfaceAlt, borderRadius: radius.md, paddingHorizontal: space.md, minHeight: 48, gap: space.sm }}>
        <Ionicons name="search-outline" size={20} color={colors.textSecondary} />
        <TextInput
          value={q} onChangeText={setQ} placeholder="Buscar herramienta" placeholderTextColor={colors.textSecondary}
          autoCorrect={false} accessibilityLabel="Buscar herramienta"
          style={{ flex: 1, color: colors.text, fontSize: 16, paddingVertical: 8 }}
        />
        {q.length > 0 ? (
          <Pressable onPress={() => setQ('')} accessibilityRole="button" accessibilityLabel="Borrar búsqueda" style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="close-circle" size={20} color={colors.textSecondary} />
          </Pressable>
        ) : null}
      </View>

      {groups.length === 0 ? (
        <EmptyBlock art="list" title="Sin resultados" text="Prueba con otra palabra, por ejemplo ahorro, deuda o presupuesto." />
      ) : null}

      {groups.map((g) => (
        <View key={g.name} style={{ gap: space.sm }}>
          <SectionHeader title={g.name} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md }}>
            {g.tools.map((t) => (
              <Card key={t.path} onPress={() => router.push(t.path as never)} accessibilityLabel={`${t.title}. ${t.desc}`} style={{ width: tileW, minHeight: 128, gap: space.xs }}>
                <IconBadge name={t.icon} size={40} />
                <AppText style={{ fontWeight: '600', marginTop: space.xs }} numberOfLines={2}>{t.title}</AppText>
                <AppText variant="caption" color={colors.textSecondary} numberOfLines={2}>{t.desc}</AppText>
              </Card>
            ))}
          </View>
        </View>
      ))}
    </Screen>
  );
}