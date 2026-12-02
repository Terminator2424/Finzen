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
      { title: 'Flujo de caja 30/60 días', desc: 'Tu saldo futuro con pagos programados', path: '/cashflow' },
    ],
  },
  {
    name: 'Planear',
    tools: [
      { title: 'Metas de ahorro', desc: 'Cuánto apartar al mes para llegar', path: '/goals' },
      { title: 'Presupuestos sugeridos', desc: 'Calculados con tu gasto real', path: '/budget-suggest' },
      { title: 'Presupuesto de este mes', desc: 'Ajuste del mes y arrastre del sobrante', path: '/budget-month' },
      { title: 'Gastos fijos', desc: 'Automáticos y detección de suscripciones', path: '/recurring' },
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