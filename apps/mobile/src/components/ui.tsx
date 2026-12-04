import React from 'react';
import {
  Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type StyleProp, type TextInputProps, type TextStyle, type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import type { ThemeColors } from '../theme/palettes';
import { useTheme } from '../theme/ThemeProvider';
import { MIN_TOUCH, elevation, radius, space } from '../theme/tokens';
import { groupDigits } from '../utils/format';

export type IconName = React.ComponentProps<typeof Ionicons>['name'];
export type Tone = 'primary' | 'success' | 'warning' | 'danger' | 'neutral';

function toneColors(c: ThemeColors, tone: Tone): { bg: string; fg: string } {
  switch (tone) {
    case 'success': return { bg: c.successSoft, fg: c.successText };
    case 'warning': return { bg: c.warningSoft, fg: c.warningText };
    case 'danger': return { bg: c.dangerSoft, fg: c.dangerText };
    case 'neutral': return { bg: c.surfaceAlt, fg: c.textSecondary };
    default: return { bg: c.primarySoft, fg: c.primaryText };
  }
}

// ───────────── Tarjeta ─────────────
export function Card({
  children, style, variant = 'default', onPress, accessibilityLabel,
}: {
  children: React.ReactNode;
  style?: ViewStyle;
  /** default = borde fino; flat = fondo suave sin borde; hero = color primario con sombra. */
  variant?: 'default' | 'flat' | 'hero';
  onPress?: () => void;
  accessibilityLabel?: string;
}) {
  const { colors, isDark } = useTheme();
  const v: ViewStyle = variant === 'hero'
    ? { backgroundColor: colors.primary, borderColor: colors.primary, ...elevation(2, isDark) }
    : variant === 'flat'
      ? { backgroundColor: colors.surfaceAlt, borderColor: 'transparent' }
      : { backgroundColor: colors.surface, borderColor: colors.border };
  if (onPress) {
    return (
      <Pressable
        onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel}
        style={({ pressed }) => [styles.card, v, style, pressed && { opacity: 0.85 }]}
      >
        {children}
      </Pressable>
    );
  }
  return <View style={[styles.card, v, style]}>{children}</View>;
}

// ───────────── Texto ─────────────
type Variant = 'title' | 'subtitle' | 'body' | 'caption' | 'big' | 'label' | 'overline';
const TEXT_STYLE: Record<Variant, { size: number; weight: '400' | '600' | '700'; spacing?: number }> = {
  title: { size: 26, weight: '700' },
  subtitle: { size: 18, weight: '700' },
  body: { size: 15, weight: '400' },
  caption: { size: 12, weight: '400' },
  big: { size: 34, weight: '700' },
  label: { size: 13, weight: '600' },
  overline: { size: 11, weight: '700', spacing: 0.6 },
};

export function AppText({
  children, variant = 'body', color, style, ...props
}: {
  children: React.ReactNode;
  variant?: Variant;
  color?: string;
  style?: StyleProp<TextStyle>;
} & Omit<React.ComponentProps<typeof Text>, 'style'>) {
  const { colors } = useTheme();
  const t = TEXT_STYLE[variant];
  return (
    <Text
      {...props}
      style={[{ fontSize: t.size, fontWeight: t.weight, color: color ?? colors.text }, t.spacing ? { letterSpacing: t.spacing } : null, style]}
    >
      {children}
    </Text>
  );
}

// ───────────── Botones ─────────────
export function Button({
  label, onPress, variant = 'primary', disabled, icon, accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  /** primary = relleno; ghost = contorno; danger = contorno rojo (acciones destructivas). */
  variant?: 'primary' | 'ghost' | 'danger';
  disabled?: boolean;
  icon?: IconName;
  accessibilityLabel?: string;
}) {
  const { colors } = useTheme();
  const bg = variant === 'primary' ? colors.primary : 'transparent';
  const border = variant === 'danger' ? colors.dangerText : colors.primary;
  const fg = variant === 'primary' ? colors.onPrimary : variant === 'danger' ? colors.dangerText : colors.primaryText;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!disabled }}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, borderColor: border, opacity: disabled ? 0.4 : pressed ? 0.8 : 1 },
      ]}
    >
      {icon ? <Ionicons name={icon} size={18} color={fg} /> : null}
      <Text style={{ color: fg, fontWeight: '700', fontSize: 16 }}>{label}</Text>
    </Pressable>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[
        styles.chip,
        { backgroundColor: selected ? colors.primary : colors.surface, borderColor: selected ? colors.primary : colors.border },
      ]}
    >
      <Text style={{ color: selected ? colors.onPrimary : colors.text, fontSize: 13, fontWeight: selected ? '600' : '400' }}>{label}</Text>
    </Pressable>
  );
}

/** Control segmentado (2 a 4 opciones). Reemplaza a los botones con "●" usados como interruptor. */
export function Segmented<T extends string>({
  options, value, onChange,
}: { options: { id: T; label: string }[]; value: T; onChange: (id: T) => void }) {
  const { colors, isDark } = useTheme();
  return (
    <View style={{ flexDirection: 'row', backgroundColor: colors.surfaceAlt, borderRadius: radius.md, padding: 4, gap: 4 }}>
      {options.map((o) => {
        const on = o.id === value;
        return (
          <Pressable
            key={o.id}
            onPress={() => onChange(o.id)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            style={[
              { flex: 1, minHeight: MIN_TOUCH, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.sm },
              on ? { backgroundColor: colors.surface, ...elevation(1, isDark) } : null,
            ]}
          >
            <Text style={{ fontSize: 14, fontWeight: on ? '700' : '500', color: on ? colors.primaryText : colors.textSecondary }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// ───────────── Campos ─────────────
export function Field({ label, error, style, ...props }: TextInputProps & { label: string; error?: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: 4 }}>
      <AppText variant="caption" color={colors.textSecondary}>{label}</AppText>
      <TextInput
        placeholderTextColor={colors.textSecondary}
        accessibilityLabel={label}
        {...(props.secureTextEntry ? { autoCorrect: false, autoComplete: 'off', importantForAutofill: 'no', spellCheck: false } : {})}
        {...props}
        style={[
          styles.input,
          { color: colors.text, borderColor: error ? colors.dangerText : colors.border, backgroundColor: colors.surfaceAlt },
          style,
        ]}
      />
      {error ? <AppText variant="caption" color={colors.dangerText}>{error}</AppText> : null}
    </View>
  );
}

export function MoneyField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <Field
      label={label}
      value={value}
      onChangeText={(t) => onChange(groupDigits(t))}
      keyboardType="number-pad"
      placeholder="0"
    />
  );
}

// ───────────── Estructura de pantalla ─────────────
export function Screen({
  children, scroll = true, edges, contentStyle,
}: { children: React.ReactNode; scroll?: boolean; edges?: Edge[]; contentStyle?: ViewStyle }) {
  const { colors } = useTheme();
  const pad: ViewStyle = { padding: space.xl, gap: space.lg };
  return (
    <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: colors.background }}>
      {scroll ? (
        <ScrollView contentContainerStyle={[pad, contentStyle]} keyboardShouldPersistTaps="handled">{children}</ScrollView>
      ) : (
        <View style={[{ flex: 1 }, pad, contentStyle]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

export function ScreenHeader({ title, right }: { title: string; right?: React.ReactNode }) {
  const { colors } = useTheme();
  const router = useRouter();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 4 }}>
      <Pressable
        onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Volver" hitSlop={8}
        style={{ width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center', marginLeft: -10 }}
      >
        <Ionicons name="chevron-back" size={26} color={colors.primaryText} />
      </Pressable>
      <View style={{ flex: 1 }}><AppText variant="title" accessibilityRole="header">{title}</AppText></View>
      {right}
    </View>
  );
}

export function SectionHeader({ title, actionLabel, onAction }: { title: string; actionLabel?: string; onAction?: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 32 }}>
      <AppText variant="subtitle" accessibilityRole="header">{title}</AppText>
      {actionLabel && onAction ? (
        <Pressable
          onPress={onAction} accessibilityRole="button" hitSlop={8}
          style={{ minHeight: MIN_TOUCH, justifyContent: 'center', paddingLeft: space.md }}
        >
          <AppText variant="label" color={colors.primaryText}>{actionLabel}</AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

export function Divider() {
  const { colors } = useTheme();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.border }} />;
}

// ───────────── Piezas de lista ─────────────
export function IconBadge({ name, tone = 'primary', size = 40 }: { name: IconName; tone?: Tone; size?: number }) {
  const { colors } = useTheme();
  const t = toneColors(colors, tone);
  return (
    <View
      accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center' }}
    >
      <Ionicons name={name} size={Math.round(size * 0.5)} color={t.fg} />
    </View>
  );
}

export function Pill({ label, tone = 'neutral' }: { label: string; tone?: Tone }) {
  const { colors } = useTheme();
  const t = toneColors(colors, tone);
  return (
    <View style={{ alignSelf: 'flex-start', backgroundColor: t.bg, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3 }}>
      <Text style={{ color: t.fg, fontSize: 12, fontWeight: '600' }}>{label}</Text>
    </View>
  );
}

/** Fila estandar: icono + titulo/subtitulo + valor a la derecha. Con onPress muestra una flecha. */
export function ListRow({
  title, subtitle, icon, tone = 'primary', right, rightColor, onPress, accessibilityLabel,
}: {
  title: string;
  subtitle?: string;
  icon?: IconName;
  tone?: Tone;
  right?: React.ReactNode;
  /** Color del valor cuando `right` es un texto. */
  rightColor?: string;
  onPress?: () => void;
  accessibilityLabel?: string;
}) {
  const { colors } = useTheme();
  const body = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 56 }}>
      {icon ? <IconBadge name={icon} tone={tone} /> : null}
      <View style={{ flex: 1 }}>
        <AppText numberOfLines={1}>{title}</AppText>
        {subtitle ? <AppText variant="caption" color={colors.textSecondary} numberOfLines={2}>{subtitle}</AppText> : null}
      </View>
      {typeof right === 'string' || typeof right === 'number'
        ? <AppText color={rightColor} style={{ fontWeight: '600' }}>{right}</AppText>
        : right}
      {onPress ? <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} /> : null}
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable
      onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? title}
      style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
    >
      {body}
    </Pressable>
  );
}

/** Estado vacio: ilustracion simple + mensaje + boton de accion opcional. */
export function EmptyState({
  icon, title, text, actionLabel, onAction,
}: { icon: IconName; title: string; text?: string; actionLabel?: string; onAction?: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={{ alignItems: 'center', gap: space.sm, paddingVertical: space.xl, paddingHorizontal: space.lg }}>
      <View
        accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
        style={{ width: 120, height: 96, alignItems: 'center', justifyContent: 'center' }}
      >
        <Svg width={120} height={96} style={StyleSheet.absoluteFill}>
          <Circle cx={60} cy={50} r={40} fill={colors.primarySoft} />
          <Circle cx={18} cy={24} r={6} fill={colors.accent} opacity={0.7} />
          <Circle cx={104} cy={72} r={9} fill={colors.accent} opacity={0.5} />
          <Circle cx={100} cy={20} r={4} fill={colors.secondary} opacity={0.6} />
        </Svg>
        <Ionicons name={icon} size={36} color={colors.primaryText} />
      </View>
      <AppText variant="subtitle" style={{ textAlign: 'center' }}>{title}</AppText>
      {text ? <AppText color={colors.textSecondary} style={{ textAlign: 'center' }}>{text}</AppText> : null}
      {actionLabel && onAction ? (
        <View style={{ alignSelf: 'stretch', marginTop: space.sm }}><Button label={actionLabel} onPress={onAction} /></View>
      ) : null}
    </View>
  );
}

// Una fila de dato: etiqueta a la izquierda (se recorta) y valor a la derecha (nunca se recorta).
export function InfoRow({ label, value, color }: { label: string; value: string; color?: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
      <AppText color={colors.textSecondary} style={{ flexShrink: 1 }} numberOfLines={1} ellipsizeMode="tail">
        {label}
      </AppText>
      <AppText color={color} style={{ flexShrink: 0 }}>
        {value}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: 1, padding: space.lg, gap: space.sm },
  button: {
    borderRadius: radius.md, borderWidth: 1.5, paddingVertical: 13, paddingHorizontal: space.lg, minHeight: 48,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm,
  },
  chip: { borderRadius: radius.pill, borderWidth: 1, paddingHorizontal: 14, minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, minHeight: 48, fontSize: 16 },
});