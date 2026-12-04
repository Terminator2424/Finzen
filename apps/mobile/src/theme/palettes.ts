/**
 * Paletas de FinZen. Cada paleta tiene modo claro y oscuro con los mismos matices.
 * Los colores semanticos tienen dos usos:
 *  - success / danger / warning: fondos, iconos, barras (no cumplen contraste como texto sobre blanco).
 *  - successText / dangerText / warningText: SIEMPRE para texto.
 * primaryText es el azul/morado mas oscuro para texto y enlaces sobre fondos claros.
 */
export interface ThemeColors {
  background: string;
  surface: string;
  /** Fondo de campos, segmentados y tarjetas planas. */
  surfaceAlt: string;
  primary: string;
  primaryText: string;
  primarySoft: string;
  secondary: string;
  accent: string;
  text: string;
  textSecondary: string;
  border: string;
  /** Texto sobre el color primario (botones). */
  onPrimary: string;
  success: string;
  successText: string;
  successSoft: string;
  danger: string;
  dangerText: string;
  dangerSoft: string;
  warning: string;
  warningText: string;
  warningSoft: string;
  /** Colores distinguibles entre si para graficos por categoria. */
  chart: string[];
}

export type PaletteId = 'purple' | 'blue' | 'rose' | 'teal';
export type ModePreference = 'light' | 'dark' | 'auto';

const lightSem = {
  success: '#10B981', successText: '#047857', successSoft: '#D1FAE5',
  danger: '#EF4444', dangerText: '#B91C1C', dangerSoft: '#FEE2E2',
  warning: '#F59E0B', warningText: '#B45309', warningSoft: '#FEF3C7',
};
const darkSem = {
  success: '#10B981', successText: '#34D399', successSoft: '#0B3B2E',
  danger: '#EF4444', dangerText: '#F87171', dangerSoft: '#3F1717',
  warning: '#F59E0B', warningText: '#FBBF24', warningSoft: '#3B2A08',
};

const chartLight = (p: string) => [p, '#F59E0B', '#10B981', '#8B5CF6', '#EC4899', '#64748B'];
const chartDark = (p: string) => [p, '#FBBF24', '#34D399', '#A78BFA', '#F472B6', '#94A3B8'];

export const PALETTES: Record<PaletteId, { label: string; light: ThemeColors; dark: ThemeColors }> = {
  purple: {
    label: 'Morado',
    light: {
      background: '#FAFAFC', surface: '#FFFFFF', surfaceAlt: '#F3F0FA',
      primary: '#7C3AED', primaryText: '#6D28D9', primarySoft: '#EDE9FE',
      secondary: '#A78BFA', accent: '#C4B5FD',
      text: '#1F1B2E', textSecondary: '#6B7280', border: '#E9E5F5', onPrimary: '#FFFFFF',
      ...lightSem, chart: chartLight('#7C3AED'),
    },
    dark: {
      background: '#0F0A1E', surface: '#1A1230', surfaceAlt: '#231A3D',
      primary: '#A78BFA', primaryText: '#A78BFA', primarySoft: '#2E2250',
      secondary: '#7C3AED', accent: '#C4B5FD',
      text: '#F5F3FF', textSecondary: '#9CA3AF', border: '#2B2147', onPrimary: '#0F0A1E',
      ...darkSem, chart: chartDark('#A78BFA'),
    },
  },
  rose: {
    label: 'Rosa',
    light: {
      background: '#FFF7F8', surface: '#FFFFFF', surfaceAlt: '#FDEDEF',
      primary: '#E11D48', primaryText: '#BE123C', primarySoft: '#FFE4E6',
      secondary: '#FB7185', accent: '#FECDD3',
      text: '#2A1318', textSecondary: '#6B7280', border: '#F8DCE0', onPrimary: '#FFFFFF',
      ...lightSem, chart: chartLight('#E11D48'),
    },
    dark: {
      background: '#1A0B0F', surface: '#2A1219', surfaceAlt: '#351821',
      primary: '#FB7185', primaryText: '#FB7185', primarySoft: '#4A1D26',
      secondary: '#E11D48', accent: '#FECDD3',
      text: '#FFF1F2', textSecondary: '#9CA3AF', border: '#43202A', onPrimary: '#1A0B0F',
      ...darkSem, chart: chartDark('#FB7185'),
    },
  },
  teal: {
    label: 'Turquesa',
    light: {
      background: '#F0FDFA', surface: '#FFFFFF', surfaceAlt: '#E0F5F1',
      primary: '#0F766E', primaryText: '#115E59', primarySoft: '#CCFBF1',
      secondary: '#2DD4BF', accent: '#99F6E4',
      text: '#0B1F1D', textSecondary: '#6B7280', border: '#CDEBE6', onPrimary: '#FFFFFF',
      ...lightSem, chart: chartLight('#0F766E'),
    },
    dark: {
      background: '#07191A', surface: '#0E2A2B', surfaceAlt: '#153637',
      primary: '#2DD4BF', primaryText: '#2DD4BF', primarySoft: '#0F3B37',
      secondary: '#0F766E', accent: '#99F6E4',
      text: '#F0FDFA', textSecondary: '#9CA3AF', border: '#1D4244', onPrimary: '#07191A',
      ...darkSem, chart: chartDark('#2DD4BF'),
    },
  },
  blue: {
    label: 'Azul cielo',
    light: {
      background: '#F0F9FF', surface: '#FFFFFF', surfaceAlt: '#E6F3FB',
      primary: '#0284C7', primaryText: '#0369A1', primarySoft: '#DDF1FC',
      secondary: '#38BDF8', accent: '#BAE6FD',
      text: '#0C1B2A', textSecondary: '#6B7280', border: '#D7ECF8', onPrimary: '#FFFFFF',
      ...lightSem, chart: chartLight('#0284C7'),
    },
    dark: {
      background: '#0A1520', surface: '#132235', surfaceAlt: '#1A2C42',
      primary: '#38BDF8', primaryText: '#38BDF8', primarySoft: '#0F3550',
      secondary: '#0284C7', accent: '#BAE6FD',
      text: '#F0F9FF', textSecondary: '#9CA3AF', border: '#1F3550', onPrimary: '#0A1520',
      ...darkSem, chart: chartDark('#38BDF8'),
    },
  },
};