import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Path, Polyline, Text as SvgText } from 'react-native-svg';
import { useTheme } from '../theme/ThemeProvider';
import { AppText } from './ui';

/** Barra de progreso. `level` cambia el color: ok = primario, warn = ambar, over = rojo. */
export function ProgressBar({ ratio, level = 'ok', height = 8 }: { ratio: number; level?: 'ok' | 'warn' | 'over'; height?: number }) {
  const { colors } = useTheme();
  const color = level === 'over' ? colors.danger : level === 'warn' ? colors.warning : colors.primary;
  const pct = Math.min(100, Math.max(0, ratio * 100));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(pct) }}
      style={{ height, borderRadius: height / 2, backgroundColor: colors.border, overflow: 'hidden' }}
    >
      <View style={{ width: `${pct}%`, height, borderRadius: height / 2, backgroundColor: color }} />
    </View>
  );
}

export interface Slice { label: string; value: number }

/** Grafico circular (dona) con leyenda. Muestra el top 5 y agrupa el resto en "Otras". */
export function DonutChart({
  data, size = 150, centerLabel, emptyText = 'Aún no hay gastos este mes.',
}: { data: Slice[]; size?: number; centerLabel?: string; emptyText?: string }) {
  const { colors } = useTheme();
  const total = data.reduce((s, d) => s + d.value, 0);
  if (total <= 0) return <AppText color={colors.textSecondary}>{emptyText}</AppText>;

  const top = data.slice(0, 5);
  const rest = data.slice(5).reduce((s, d) => s + d.value, 0);
  const slices = rest > 0 ? [...top, { label: 'Otras', value: rest }] : top;
  const palette = colors.chart;
  const colorAt = (i: number) => palette[i % palette.length] ?? colors.primary;

  const r = size / 2 - 12;
  const c = size / 2;
  let angle = -Math.PI / 2;
  const paths = slices.map((s, i) => {
    const sweep = (s.value / total) * Math.PI * 2;
    const a0 = angle;
    const a1 = angle + sweep;
    angle = a1;
    const large = sweep > Math.PI ? 1 : 0;
    const pt = (a: number) => `${c + r * Math.cos(a)} ${c + r * Math.sin(a)}`;
    // Una porcion del 100 % no se puede dibujar con un solo arco: se parte en dos mitades.
    const d = sweep >= Math.PI * 2 - 1e-6
      ? `M ${pt(a0)} A ${r} ${r} 0 1 1 ${pt(a0 + Math.PI)} A ${r} ${r} 0 1 1 ${pt(a0)}`
      : `M ${pt(a0)} A ${r} ${r} 0 ${large} 1 ${pt(a1)}`;
    return <Path key={s.label} d={d} stroke={colorAt(i)} strokeWidth={22} fill="none" />;
  });

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
      <Svg width={size} height={size} accessibilityLabel="Gráfico de gastos por categoría">
        {paths}
        {centerLabel ? (
          <SvgText x={c} y={c + 5} fontSize={14} fontWeight="700" fill={colors.text} textAnchor="middle">{centerLabel}</SvgText>
        ) : null}
      </Svg>
      <View style={{ flex: 1, gap: 8 }}>
        {slices.map((s, i) => (
          <View key={s.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colorAt(i) }} />
            <AppText variant="caption" style={{ flex: 1 }} numberOfLines={1}>{s.label}</AppText>
            <AppText variant="caption" color={colors.textSecondary}>{Math.round((s.value / total) * 100)}%</AppText>
          </View>
        ))}
      </View>
    </View>
  );
}

export interface Point { label: string; value: number }

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const monthLabel = (m: string) => MONTHS[Number(m.slice(5, 7)) - 1] ?? m;

/** Linea con area suave (evolucion del patrimonio). Necesita al menos 2 puntos. */
export function LineChart({ points, width = 300, height = 130 }: { points: Point[]; width?: number; height?: number }) {
  const { colors } = useTheme();
  if (points.length < 2) {
    return <AppText color={colors.textSecondary}>La gráfica aparecerá cuando tengas al menos 2 meses de historial.</AppText>;
  }
  const pad = 14;
  const base = height - pad - 16;
  const vals = points.map((p) => p.value);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = max - min || 1;
  const xy = points.map((p, i) => ({
    x: pad + (i * (width - pad * 2)) / (points.length - 1),
    y: base - ((p.value - min) / span) * (height - pad * 2 - 16),
  }));
  const first = xy[0]!;
  const last = xy[xy.length - 1]!;
  const area = `M ${first.x} ${base} ` + xy.map((p) => `L ${p.x} ${p.y}`).join(' ') + ` L ${last.x} ${base} Z`;

  return (
    <Svg width={width} height={height} accessibilityLabel="Gráfica de evolución del patrimonio">
      <Path d={area} fill={colors.primarySoft} />
      <Polyline points={xy.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke={colors.primary} strokeWidth={3} strokeLinejoin="round" />
      {xy.map((p, i) => (
        <G key={`${points[i]!.label}-${i}`}>
          <Circle cx={p.x} cy={p.y} r={4} fill={colors.primary} />
          <SvgText x={p.x} y={height - 2} fontSize={10} fill={colors.textSecondary} textAnchor="middle">
            {monthLabel(points[i]!.label)}
          </SvgText>
        </G>
      ))}
    </Svg>
  );
}