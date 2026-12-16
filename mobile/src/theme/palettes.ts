import type { ColorScheme } from '../types/theme';

export const palettes = {
  light: {
    background: '#f5f6f2', surface: '#ffffff', surfaceMuted: '#edf1ef', border: '#e5e7eb',
    textPrimary: '#11181c', textSecondary: '#64748b',
    primary: '#0f766e', primaryPressed: '#0d9488', primaryContent: '#ffffff',
  },
  dark: {
    background: '#111613', surface: '#1a221d', surfaceMuted: '#202a25', border: '#2a352e',
    textPrimary: '#f5f6f2', textSecondary: '#9ca89e',
    primary: '#0f766e', primaryPressed: '#0d9488', primaryContent: '#ffffff',
  },
} as const;

export const semanticColors = {
  calories: '#ef4444', caloriesWarning: '#f97316', protein: '#3b82f6',
  carbohydrate: '#f59e0b', fat: '#ec4899', water: '#0284c7',
  success: '#059669', danger: '#dc2626',
} as const;

export type ThemePalette = (typeof palettes)[ColorScheme];
