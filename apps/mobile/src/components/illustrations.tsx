import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import { useTheme } from '../theme/ThemeProvider';
import { space } from '../theme/tokens';
import { AppText, Button } from './ui';

export type ArtKind = 'cards' | 'list' | 'chart' | 'people' | 'check';

/** Ilustraciones minimalistas dibujadas con los colores del tema. */
export function EmptyArt({ kind }: { kind: ArtKind }) {
  const { colors } = useTheme();
  const p = colors.primary;
  const soft = colors.primarySoft;
  const acc = colors.accent;
  const line = colors.border;
  const card = colors.surface;
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={160} height={110} viewBox="0 0 160 110">
        <Circle cx={80} cy={55} r={46} fill={soft} />
        <Circle cx={22} cy={28} r={5} fill={acc} />
        <Circle cx={140} cy={82} r={7} fill={acc} opacity={0.7} />
        {kind === 'cards' && (
          <>
            <Rect x={38} y={34} width={76} height={48} rx={10} fill={acc} transform="rotate(-8 76 58)" />
            <Rect x={46} y={40} width={76} height={48} rx={10} fill={p} />
            <Rect x={46} y={52} width={76} height={8} fill={soft} opacity={0.55} />
            <Rect x={54} y={72} width={22} height={6} rx={3} fill={card} />
          </>
        )}
        {kind === 'list' && (
          <>
            <Rect x={48} y={20} width={64} height={72} rx={10} fill={card} stroke={line} strokeWidth={1.5} />
            <Circle cx={60} cy={38} r={5} fill={p} />
            <Rect x={70} y={35} width={32} height={6} rx={3} fill={line} />
            <Circle cx={60} cy={56} r={5} fill={acc} />
            <Rect x={70} y={53} width={26} height={6} rx={3} fill={line} />
            <Circle cx={60} cy={74} r={5} fill={acc} />
            <Rect x={70} y={71} width={30} height={6} rx={3} fill={line} />
          </>
        )}
        {kind === 'chart' && (
          <>
            <Rect x={46} y={62} width={16} height={30} rx={4} fill={acc} />
            <Rect x={68} y={46} width={16} height={46} rx={4} fill={colors.secondary} />
            <Rect x={90} y={30} width={16} height={62} rx={4} fill={p} />
            <Line x1={38} y1={93} x2={118} y2={93} stroke={line} strokeWidth={2} strokeLinecap="round" />
          </>
        )}
        {kind === 'people' && (
          <>
            <Circle cx={98} cy={48} r={9} fill={acc} />
            <Path d="M82 90 C82 72 114 72 114 90 Z" fill={acc} />
            <Circle cx={66} cy={44} r={11} fill={p} />
            <Path d="M46 90 C46 68 86 68 86 90 Z" fill={p} />
          </>
        )}
        {kind === 'check' && (
          <>
            <Circle cx={80} cy={55} r={28} fill={p} />
            <Path d="M67 56 L77 66 L94 46" stroke={colors.onPrimary} strokeWidth={5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </>
        )}
      </Svg>
    </View>
  );
}

export function EmptyBlock({
  art, title, text, actionLabel, onAction,
}: { art: ArtKind; title: string; text?: string; actionLabel?: string; onAction?: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={{ alignItems: 'center', gap: space.sm, paddingVertical: space.lg, paddingHorizontal: space.md }}>
      <EmptyArt kind={art} />
      <AppText variant="subtitle" style={{ textAlign: 'center' }}>{title}</AppText>
      {text ? <AppText color={colors.textSecondary} style={{ textAlign: 'center' }}>{text}</AppText> : null}
      {actionLabel && onAction ? (
        <View style={{ alignSelf: 'stretch', marginTop: space.sm }}><Button label={actionLabel} onPress={onAction} /></View>
      ) : null}
    </View>
  );
}