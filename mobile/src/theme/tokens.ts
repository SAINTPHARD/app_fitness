import { semanticColors } from './palettes';

export const spacing = {
  none: 0, xs: 4, sm: 8, md: 12, base: 16, lg: 20, xl: 24, xxl: 32, xxxl: 40, huge: 48,
} as const;

export const typography = {
  size: { xs: 12, sm: 14, base: 16, lg: 18, xl: 20, title: 28, display: 32 },
  lineHeight: { xs: 16, sm: 20, base: 24, lg: 28, xl: 30, title: 36, display: 40 },
  weight: { regular: '400', medium: '500', semibold: '600', bold: '700' },
} as const;

export const radii = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, pill: 999 } as const;

export const shadows = {
  ios: { card: { color: '#172018', opacity: 0.08, radius: 12, offset: { width: 0, height: 4 } } },
  android: { card: { elevation: 2 } },
} as const;

export const touchTarget = { minWidth: 44, minHeight: 44 } as const;
export const feedbackTokens = { success: '#059669', warning: '#f97316', danger: '#dc2626', info: '#0ea5e9' } as const;
export const chartTokens = { grid: '#e5e7eb', axis: '#667066', series: [semanticColors.calories, '#0ea5e9', '#f59e0b', '#ec4899', '#06b6d4'] } as const;
