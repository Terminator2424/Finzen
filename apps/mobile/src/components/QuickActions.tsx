import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeProvider';
import { radius, space } from '../theme/tokens';
import { AppText, IconBadge, type IconName, type Tone } from './ui';

interface Ctx { open: () => void }
const QuickCtx = createContext<Ctx>({ open: () => {} });
export const useQuickActions = () => useContext(QuickCtx);

interface Action { label: string; icon: IconName; tone: Tone; path: string; params?: Record<string, string> }
const ACTIONS: Action[] = [
  { label: 'Gasto', icon: 'arrow-up-outline', tone: 'danger', path: '/transaction/new' },
  { label: 'Ingreso', icon: 'arrow-down-outline', tone: 'success', path: '/transaction/new', params: { kind: 'income' } },
  { label: 'Transferir', icon: 'swap-horizontal-outline', tone: 'primary', path: '/transfer' },
  { label: 'Escanear recibo', icon: 'scan-outline', tone: 'primary', path: '/scan' },
  { label: 'Dictar', icon: 'mic-outline', tone: 'primary', path: '/transaction/new' },
  { label: 'Abono a deuda', icon: 'card-outline', tone: 'warning', path: '/transaction/new', params: { kind: 'debt' } },
];

function Sheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { colors } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const anim = useRef(new Animated.Value(0)).current;
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      Animated.timing(anim, { toValue: 1, duration: 220, useNativeDriver: true }).start();
    } else {
      Animated.timing(anim, { toValue: 0, duration: 160, useNativeDriver: true }).start(({ finished }) => {
        if (finished) setMounted(false);
      });
    }
  }, [visible, anim]);

  if (!mounted) return null;

  const go = (a: Action) => {
    onClose();
    setTimeout(() => router.push((a.params ? { pathname: a.path, params: a.params } : a.path) as never), 120);
  };
  const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [360, 0] });
  const backdrop = anim.interpolate({ inputRange: [0, 1], outputRange: [0, 0.45] });

  return (
    <Modal transparent visible animationType="none" statusBarTranslucent onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#000', opacity: backdrop }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel="Cerrar" />
        </Animated.View>
        <Animated.View
          style={{
            transform: [{ translateY }], backgroundColor: colors.surface,
            borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl,
            padding: space.xl, paddingBottom: space.xl + insets.bottom, gap: space.lg,
          }}
        >
          <View style={{ alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border }} />
          <AppText variant="subtitle" accessibilityRole="header">Agregar</AppText>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: space.lg, columnGap: '3.5%' }}>
            {ACTIONS.map((a) => (
              <Pressable
                key={a.label}
                onPress={() => go(a)}
                accessibilityRole="button"
                accessibilityLabel={a.label}
                style={({ pressed }) => ({ width: '31%', alignItems: 'center', gap: space.sm, minHeight: 44, opacity: pressed ? 0.7 : 1 })}
              >
                <IconBadge name={a.icon} tone={a.tone} size={56} />
                <AppText variant="label" style={{ textAlign: 'center' }}>{a.label}</AppText>
              </Pressable>
            ))}
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

export function QuickActionsProvider({ children }: { children: React.ReactNode }) {
  const [visible, setVisible] = useState(false);
  const open = useCallback(() => setVisible(true), []);
  const close = useCallback(() => setVisible(false), []);
  const value = useMemo(() => ({ open }), [open]);
  return (
    <QuickCtx.Provider value={value}>
      {children}
      <Sheet visible={visible} onClose={close} />
    </QuickCtx.Provider>
  );
}