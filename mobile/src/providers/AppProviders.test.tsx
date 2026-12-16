import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { Pressable, Text } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import * as SecureStore from 'expo-secure-store';
import { useAuth } from '../contexts/AuthContext';
import { ThemeProvider, useTheme } from '../contexts/ThemeContext';
import { ApiError, apiClient } from '../services/api';
import { currentUserQueryKey, getCurrentUser, requestLogin } from '../services/auth';
import { AppProviders } from './AppProviders';

jest.mock('../config/environment', () => ({
  appConfig: { appEnv: 'development', apiUrl: 'https://api.example.invalid', isApiConfigured: true },
}));

jest.mock('../services/auth', () => ({
  ...jest.requireActual('../services/auth'),
  getCurrentUser: jest.fn(),
  requestLogin: jest.fn(),
}));

jest.mock('../services/query-client', () => ({
  ...jest.requireActual('../services/query-client'),
  createAppQueryClient: () => {
    const { createAppQueryClient } = jest.requireActual<typeof import('../services/query-client')>('../services/query-client');
    const client = createAppQueryClient();
    const defaults = client.getDefaultOptions();
    // Tests unmount providers without waiting for the production cache timer.
    client.setDefaultOptions({ ...defaults, queries: { ...defaults.queries, gcTime: Infinity } });
    return client;
  },
}));

const user = { id: 1, nome: 'Nome de teste', email: 'teste@example.invalid' };
const tokens = { accessToken: 'test-access', refreshToken: 'test-refresh' };

function ProviderProbe() {
  const { status, restoreError, restoreSession, signIn, signOut } = useAuth();
  const { isReady, preference } = useTheme();
  const queryClient = useQueryClient();
  const hasUser = Boolean(queryClient.getQueryData(currentUserQueryKey));
  return (
    <>
      <Text>{`${status}:${preference}:${String(isReady)}:${String(hasUser)}`}</Text>
      {restoreError ? <Text>{restoreError}</Text> : null}
      <Pressable accessibilityLabel="Recuperar" onPress={() => void restoreSession()} />
      <Pressable accessibilityLabel="Entrar" onPress={() => void signIn({ email: user.email, password: 'test-only' })} />
      <Pressable accessibilityLabel="Sair" onPress={() => void signOut()} />
    </>
  );
}

async function renderProviders() {
  return render(
    <ThemeProvider>
      <AppProviders><ProviderProbe /></AppProviders>
    </ThemeProvider>,
  );
}

describe('provider initialization', () => {
  beforeEach(async () => {
    // The production client is a singleton, so reset the session gate between scenarios.
    await apiClient.session.startSession(tokens);
    jest.clearAllMocks();
    jest.mocked(SecureStore.getItemAsync).mockResolvedValue(null);
    jest.mocked(getCurrentUser).mockResolvedValue(user);
    jest.mocked(requestLogin).mockResolvedValue(tokens);
  });

  it('initializes theme and query client without a profile request when no tokens exist', async () => {
    const screen = await renderProviders();
    expect(await screen.findByText('signedOut:system:true:false')).toBeTruthy();
    expect(getCurrentUser).not.toHaveBeenCalled();
  });

  it('restores through the real profile contract and removes both tokens and cached user on exit', async () => {
    jest.mocked(SecureStore.getItemAsync).mockResolvedValue(JSON.stringify(tokens));
    const screen = await renderProviders();
    expect(await screen.findByText('signedIn:system:true:true', {}, { timeout: 5000 })).toBeTruthy();
    expect(getCurrentUser).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByLabelText('Sair'));
    expect(await screen.findByText('signedOut:system:true:false')).toBeTruthy();
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledTimes(1);
  });

  it('recovers automatically after one transient timeout without removing the stored session', async () => {
    jest.mocked(SecureStore.getItemAsync).mockResolvedValue(JSON.stringify(tokens));
    jest.mocked(getCurrentUser).mockRejectedValueOnce(
      new ApiError('timeout', null, 'REQUEST_TIMEOUT', 'GET', '/usuarios/me'),
    );
    const screen = await renderProviders();
    expect(await screen.findByText('signedIn:system:true:true', {}, { timeout: 5000 })).toBeTruthy();
    expect(getCurrentUser).toHaveBeenCalledTimes(2);
    expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();
  });

  it('retains the stored session after repeated timeouts and allows manual retry', async () => {
    jest.mocked(SecureStore.getItemAsync).mockResolvedValue(JSON.stringify(tokens));
    jest.mocked(getCurrentUser)
      .mockRejectedValueOnce(new ApiError('timeout', null, 'REQUEST_TIMEOUT', 'GET', '/usuarios/me'))
      .mockRejectedValueOnce(new ApiError('timeout', null, 'REQUEST_TIMEOUT', 'GET', '/usuarios/me'));
    const screen = await renderProviders();
    expect(await screen.findByText('restoreFailed:system:true:false', {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByText('O servidor demorou para responder. Tente novamente.')).toBeTruthy();
    expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByLabelText('Recuperar'));
    expect(await screen.findByText('signedIn:system:true:true', {}, { timeout: 5000 })).toBeTruthy();
    expect(getCurrentUser).toHaveBeenCalledTimes(3);
  }, 10000);

  it('persists login tokens and requires profile confirmation before unlocking the session', async () => {
    const screen = await renderProviders();
    expect(await screen.findByText('signedOut:system:true:false')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Entrar'));
    expect(await screen.findByText('signedIn:system:true:true')).toBeTruthy();
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith(expect.any(String), JSON.stringify(tokens));
  });
});
