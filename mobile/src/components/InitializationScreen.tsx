import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { appConfig } from '../config/environment';
import { useTheme } from '../contexts/ThemeContext';
import { isDevelopmentBuild } from '../utils/is-development';

interface InitializationScreenProps {
  readonly loading?: boolean;
}

export function InitializationScreen({ loading = false }: InitializationScreenProps) {
  const { palette } = useTheme();

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: palette.background }]}>
      <View style={styles.content}>
        <View style={[styles.mark, { backgroundColor: palette.primary }]}>
          <Text style={[styles.markText, { color: palette.primaryContent }]}>SF</Text>
        </View>
        <Text style={[styles.title, { color: palette.textPrimary }]}>System Fitness</Text>
        <Text style={[styles.description, { color: palette.textSecondary }]}>
          {loading ? 'Carregando configuração…' : 'Aplicativo inicializado'}
        </Text>
        {loading ? <ActivityIndicator accessibilityLabel="Carregando configuração" color={palette.primaryPressed} /> : null}
        {!loading ? (
          <Text style={[styles.detail, { color: palette.textSecondary }]}>
            API: {appConfig.isApiConfigured ? 'configurada' : 'aguardando configuração'}
          </Text>
        ) : null}
        {!loading && appConfig.appEnv === 'development' && isDevelopmentBuild() ? (
          <Text style={[styles.detail, { color: palette.textSecondary }]}>
            Ambiente: {appConfig.appEnv}
          </Text>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  content: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 },
  mark: { width: 64, height: 64, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  markText: { fontSize: 20, fontWeight: '700' },
  title: { fontSize: 28, lineHeight: 36, fontWeight: '700', textAlign: 'center' },
  description: { fontSize: 16, lineHeight: 24, textAlign: 'center' },
  detail: { fontSize: 14, lineHeight: 20, textAlign: 'center' },
});
