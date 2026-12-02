import React from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText, Card, ScreenHeader } from '../src/components/ui';
import { useTheme } from '../src/theme/ThemeProvider';

interface Tool { title: string; desc: string; path: string }
interface Group { name: string; tools: Tool[] }

const GROUPS: Group[] = [
  {
    name: 'Cómo voy',
    tools: [
      { title: 'Resumen del mes', desc: 'Qué ahorraste y dónde gastaste más', path: '/summary' },
      { title: 'Cómo va el mes', desc: 'Proyección de gasto a fin de mes', path: '/forecast' },
      { title: 'Salud financiera', desc: 'Puntaje de ahorro, fondo y deudas', path: '/health' },
      { title: 'Regla 50/30/20', desc: 'Necesidades, gustos y ahorro', path: '/rule' },
      { title: 'Resumen del año', desc: 'Mes a mes, mejor y peor mes', path: '/year' },
      { title: 'Qué días gastas más', desc: 'Patrón por día de la semana', path: '/weekday' },
      { title: 'Dónde más gastas', desc: 'Tus comercios principales', path: '/merchants' },
      { title: 'Gastos hormiga', desc: 'Compras pequeñas que suman', path: '/ants' },
      { title: 'Costo anual de gastos fijos', desc: 'Cuánto pesan en el año', path: '/fixedcost' },
      { title: 'Flujo de caja 30/60 días', desc: 'Tu saldo futuro con pagos programados', path: '/cashflow' },
    ],
  },
  {
    name: 'Planear',
    tools: [
      { title: '¿Cuánto puedo gastar hoy?', desc: 'Tu cupo diario según presupuestos', path: '/daily' },
      { title: 'Agenda de pagos', desc: 'Próximos 60 días semana por semana', path: '/agenda' },
      { title: 'Metas de ahorro', desc: 'Cuánto apartar al mes para llegar', path: '/goals' },
      { title: 'Reto de 52 semanas', desc: 'Ahorra un poco más cada semana', path: '/challenge' },
      { title: 'Fondo de emergencia', desc: 'Tu meta y cuándo llegas', path: '/emergency' },
      { title: 'Presupuestos sugeridos', desc: 'Calculados con tu gasto real', path: '/budget-suggest' },
      { title: 'Presupuesto de este mes', desc: 'Ajuste del mes y arrastre del sobrante', path: '/budget-month' },
      { title: 'Gastos fijos', desc: 'Automáticos y detección de suscripciones', path: '/recurring' },
      { title: 'Ingresos fijos', desc: 'Sueldo y otros que se repiten', path: '/income' },
      { title: 'Lista de deseos', desc: 'Cuándo puedes comprar cada cosa', path: '/wishlist' },
    ],
  },
  {
    name: 'Calculadoras',
    tools: [
      { title: 'Calculadora de ahorro', desc: 'Cuánto tendrás y cuándo llegas', path: '/calc' },
      { title: 'Simulador de crédito', desc: 'Cuota, intereses y abono extra', path: '/loan' },
      { title: 'Mi sueldo neto y prestaciones', desc: 'Salud, pensión, prima y cesantías', path: '/payroll' },
      { title: 'Dividir una cuenta', desc: 'Entre amigos, con propina', path: '/split' },
    ],
  },
  {
    name: 'Decidir',
    tools: [
      { title: '¿Puedo comprarlo?', desc: 'De contado o a cuotas', path: '/afford' },
      { title: 'Avalancha vs. bola de nieve', desc: 'Cómo pagar tus deudas más rápido', path: '/payoff' },
      { title: 'Mis categorías', desc: 'Crea y edita las tuyas', path: '/categories' },
    ],
  },
];

export default function ToolsScreen() {
  const { colors } = useTheme();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }}>
        <ScreenHeader title="Herramientas" />
        {GROUPS.map((g) => (
          <View key={g.name} style={{ gap: 8 }}>
            <AppText variant="subtitle">{g.name}</AppText>
            {g.tools.map((t) => (
              <Pressable key={t.path} onPress={() => router.push(t.path as never)}>
                <Card style={{ gap: 2 }}>
                  <AppText>{t.title}</AppText>
                  <AppText variant="caption" color={colors.textSecondary}>{t.desc}</AppText>
                </Card>
              </Pressable>
            ))}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}