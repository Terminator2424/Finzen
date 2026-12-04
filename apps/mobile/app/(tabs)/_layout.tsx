import React from 'react';
import { Pressable, View, type ColorValue } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { QuickActionsProvider, useQuickActions } from '../../src/components/QuickActions';
import { useTheme } from '../../src/theme/ThemeProvider';
import { elevation } from '../../src/theme/tokens';

type IconName = React.ComponentProps<typeof Ionicons>['name'];
const tab = (title: string, on: IconName, off: IconName) => ({
  title,
  tabBarIcon: ({ color, size, focused }: { color: ColorValue; size: number; focused: boolean }) => (
    <Ionicons name={focused ? on : off} size={size} color={color} />
  ),
});

function TabsInner() {
  const { colors, isDark } = useTheme();
  const { open } = useQuickActions();
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: colors.primaryText,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarLabelStyle: { fontSize: 10, fontWeight: '600' },
        tabBarAllowFontScaling: false,
        tabBarStyle: {
          backgroundColor: colors.surface, borderTopColor: colors.border, elevation: 0,
          height: 62 + insets.bottom, paddingBottom: insets.bottom + 6, paddingTop: 6,
        },
      }}
    >
      <Tabs.Screen name="index" options={tab('Inicio', 'home', 'home-outline')} />
      <Tabs.Screen name="transactions" options={tab('Movimientos', 'swap-vertical', 'swap-vertical-outline')} />
      <Tabs.Screen
        name="add"
        options={{
          title: 'Agregar',
          tabBarButton: () => (
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
              <Pressable
                onPress={open}
                accessibilityRole="button"
                accessibilityLabel="Agregar movimiento"
                style={({ pressed }) => ({
                  width: 50, height: 50, borderRadius: 25, backgroundColor: colors.primary,
                  alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.85 : 1, ...elevation(2, isDark),
                })}
              >
                <Ionicons name="add" size={28} color={colors.onPrimary} />
              </Pressable>
            </View>
          ),
        }}
      />
      <Tabs.Screen name="debts" options={tab('Cuentas', 'wallet', 'wallet-outline')} />
      <Tabs.Screen name="herramientas" options={tab('Herramientas', 'apps', 'apps-outline')} />
      <Tabs.Screen name="assistant" options={{ href: null }} />
      <Tabs.Screen name="settings" options={{ href: null }} />
    </Tabs>
  );
}

export default function TabsLayout() {
  return (
    <QuickActionsProvider>
      <TabsInner />
    </QuickActionsProvider>
  );
}