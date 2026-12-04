import type { ViewStyle } from 'react-native';

/** Espaciado en dp. Usar siempre estos valores en vez de numeros sueltos. */
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 } as const;

/** Radios de borde. */
export const radius = { sm: 8, md: 12, lg: 16, xl: 24, pill: 999 } as const;

/** Escala tipografica (sp). */
export const font = { overline: 11, caption: 12, label: 13, body: 15, bodyLg: 16, subtitle: 18, title: 26, display: 34 } as const;

/** Tamano minimo de un objetivo tactil (dp). */
export const MIN_TOUCH = 44;

/** Sombra por nivel (0 = ninguna). En modo oscuro no se dibuja: se separa con color de superficie. */
export function elevation(level: 0 | 1 | 2 | 3, isDark: boolean): ViewStyle {
  if (level === 0 || isDark) return {};
  return {
    shadowColor: '#0B2540',
    shadowOpacity: 0.06 + level * 0.04,
    shadowRadius: 2 + level * 4,
    shadowOffset: { width: 0, height: level * 2 },
    elevation: level + 1,
  };
}