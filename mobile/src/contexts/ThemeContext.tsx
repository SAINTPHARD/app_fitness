import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { PropsWithChildren } from 'react';
import { useColorScheme } from 'react-native';
import type { ColorScheme, ThemePreference } from '../types/theme';
import { palettes } from '../theme/palettes';
import type { ThemePalette } from '../theme/palettes';

const THEME_PREFERENCE_KEY = 'system-fitness.theme-preference';

export function resolveColorScheme(
  preference: ThemePreference,
  systemScheme: ColorScheme | null | undefined,
): ColorScheme {
  return preference === 'system' ? systemScheme ?? 'light' : preference;
}

export function isThemePreference(value: string | null): value is ThemePreference {
  return value === 'system' || value === 'light' || value === 'dark';
}

interface ThemeContextValue {
  readonly preference: ThemePreference;
  readonly colorScheme: ColorScheme;
  readonly palette: ThemePalette;
  readonly isReady: boolean;
  readonly setPreference: (preference: ThemePreference) => Promise<void>;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: PropsWithChildren) {
  const systemScheme = useColorScheme();
  const [preference, setPreferenceState] = useState<ThemePreference>('system');
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(THEME_PREFERENCE_KEY)
      .then((stored) => {
        if (mounted && stored && isThemePreference(stored)) setPreferenceState(stored);
      })
      .catch(() => undefined)
      .finally(() => {
        if (mounted) setIsReady(true);
      });
    return () => { mounted = false; };
  }, []);

  const setPreference = useCallback(async (next: ThemePreference) => {
    await AsyncStorage.setItem(THEME_PREFERENCE_KEY, next);
    setPreferenceState(next);
  }, []);

  const colorScheme = resolveColorScheme(preference, systemScheme);
  const value = useMemo<ThemeContextValue>(() => ({
    preference,
    colorScheme,
    palette: palettes[colorScheme],
    isReady,
    setPreference,
  }), [preference, colorScheme, isReady, setPreference]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const value = useContext(ThemeContext);
  if (!value) throw new Error('useTheme must be used within ThemeProvider.');
  return value;
}
