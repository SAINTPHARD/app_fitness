import React, { Component } from 'react';
import type { ErrorInfo, PropsWithChildren, ReactNode } from 'react';
import { Pressable, StyleSheet, Text, useColorScheme, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { palettes } from '../theme/palettes';

interface State { readonly hasError: boolean; }
interface Props extends PropsWithChildren { readonly fallback?: ReactNode; }

function ErrorFallback({ onRetry }: { readonly onRetry: () => void }) {
  const scheme = useColorScheme() ?? 'light';
  const palette = palettes[scheme];
  return (
    <SafeAreaView style={[styles.container, { backgroundColor: palette.background }]}>
      <View style={styles.content}>
        <Text style={[styles.title, { color: palette.textPrimary }]}>Não foi possível iniciar</Text>
        <Text style={[styles.message, { color: palette.textSecondary }]}>
          Tente novamente. Se o problema continuar, reinicie o aplicativo.
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Tentar inicializar o aplicativo novamente"
          onPress={onRetry}
          style={({ pressed }) => [
            styles.button,
            { backgroundColor: pressed ? palette.primaryPressed : palette.primary },
          ]}
        >
          <Text style={[styles.buttonText, { color: palette.primaryContent }]}>Tentar novamente</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

export class AppErrorBoundary extends Component<Props, State> {
  override state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  override componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // A Fase 1 intentionally avoids reporting stack traces or user data.
  }

  private retry = () => this.setState({ hasError: false });

  override render() {
    if (!this.state.hasError) return this.props.children;
    if (this.props.fallback) return this.props.fallback;
    return <ErrorFallback onRetry={this.retry} />;
  }
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { flex: 1, padding: 24, justifyContent: 'center', alignItems: 'center', gap: 16 },
  title: { fontSize: 24, fontWeight: '700', textAlign: 'center' },
  message: { fontSize: 16, lineHeight: 24, textAlign: 'center' },
  button: { minWidth: 44, minHeight: 44, paddingHorizontal: 20, paddingVertical: 12, borderRadius: 12, justifyContent: 'center' },
  buttonText: { fontSize: 16, fontWeight: '600' },
});
