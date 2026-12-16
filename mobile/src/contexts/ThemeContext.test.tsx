import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Text, Pressable } from 'react-native';
import { ThemeProvider, resolveColorScheme, useTheme } from './ThemeContext';

function ThemeProbe() {
  const { preference, colorScheme, isReady, setPreference } = useTheme();
  return (
    <>
      <Text>{`${preference}:${colorScheme}:${String(isReady)}`}</Text>
      <Pressable accessibilityLabel="Select dark theme" onPress={() => void setPreference('dark')}>
        <Text>Dark</Text>
      </Pressable>
    </>
  );
}

describe('theme foundation', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('resolves system, light, and dark selections', () => {
    expect(resolveColorScheme('system', 'dark')).toBe('dark');
    expect(resolveColorScheme('light', 'dark')).toBe('light');
    expect(resolveColorScheme('dark', 'light')).toBe('dark');
    expect(resolveColorScheme('system', null)).toBe('light');
  });

  it('loads and persists the theme preference in AsyncStorage', async () => {
    await AsyncStorage.setItem('system-fitness.theme-preference', 'light');
    const screen = await render(<ThemeProvider><ThemeProbe /></ThemeProvider>);
    expect(await screen.findByText('light:light:true')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Select dark theme'));
    expect(await screen.findByText('dark:dark:true')).toBeTruthy();
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      'system-fitness.theme-preference',
      'dark',
    );
  });
});
