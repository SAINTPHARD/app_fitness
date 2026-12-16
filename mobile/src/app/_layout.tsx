import 'react-native-gesture-handler';
import { Stack } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { AppErrorBoundary } from '../components/AppErrorBoundary';
import { InitializationScreen } from '../components/InitializationScreen';
import { useAuth } from '../contexts/AuthContext';
import { ThemeProvider, useTheme } from '../contexts/ThemeContext';
import { perfilCompleto } from '../features/onboarding/model';
import { useCurrentUser } from '../hooks/useCurrentUser';
import { AppProviders } from '../providers/AppProviders';

function RootNavigator() {
  const { colorScheme, isReady, palette } = useTheme();
  const { status } = useAuth();
  const { data: user } = useCurrentUser();
  const completo = Boolean(user && perfilCompleto(user));

  if (!isReady) return <InitializationScreen loading />;

  return (
    <>
      <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: palette.background } }}>
        <Stack.Screen name="index" />
        <Stack.Protected guard={status === 'signedOut'}>
          <Stack.Screen name="boas-vindas" />
          <Stack.Screen name="login" />
          <Stack.Screen name="cadastro" />
        </Stack.Protected>
        <Stack.Protected guard={status === 'signedIn'}>
          <Stack.Protected guard={Boolean(user) && !completo}>
            <Stack.Screen name="onboarding" />
          </Stack.Protected>
          <Stack.Protected guard={completo}>
            <Stack.Screen name="(abas)" />
            <Stack.Screen name="configuracoes" options={{ headerShown: true, title: 'Configurações', headerTintColor: palette.textPrimary, headerStyle: { backgroundColor: palette.surface } }} />
          </Stack.Protected>
        </Stack.Protected>
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <AppErrorBoundary>
      <SafeAreaProvider>
        <ThemeProvider>
          <AppProviders>
            <RootNavigator />
          </AppProviders>
        </ThemeProvider>
      </SafeAreaProvider>
    </AppErrorBoundary>
  );
}
