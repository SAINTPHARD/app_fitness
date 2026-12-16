import * as SecureStore from 'expo-secure-store';
import type { AuthTokens } from '../../types/auth';
import { ApiError } from './error';

export interface TokenStore {
  getTokens(): Promise<AuthTokens | null>;
  saveTokens(tokens: AuthTokens): Promise<void>;
  clearTokens(): Promise<void>;
}

export async function requireSecureStorage(): Promise<void> {
  if (!await SecureStore.isAvailableAsync()) {
    throw new ApiError(
      'O armazenamento seguro está indisponível neste dispositivo.',
      null, 'SECURE_STORAGE_UNAVAILABLE', 'LOCAL', '/session',
    );
  }
}

export function createSecureTokenStore(apiUrl: string | null): TokenStore {
  // One atomic record per backend, so changing servers never forwards an old token.
  const backendKey = Array.from(apiUrl ?? '', (char) => char.codePointAt(0)?.toString(16)).join('-');
  const key = `system-fitness.session.v2-${backendKey}`;

  return {
    async getTokens() {
      await requireSecureStorage();
      const raw = await SecureStore.getItemAsync(key);
      if (!raw) return null;
      const tokens: unknown = JSON.parse(raw);
      if (tokens && typeof tokens === 'object' &&
          'accessToken' in tokens && typeof tokens.accessToken === 'string' && tokens.accessToken.trim() &&
          'refreshToken' in tokens && typeof tokens.refreshToken === 'string' && tokens.refreshToken.trim()) {
        return { accessToken: tokens.accessToken, refreshToken: tokens.refreshToken };
      }
      throw new ApiError('Sessão local inválida.', null, 'INVALID_STORED_SESSION', 'LOCAL', '/session');
    },
    async saveTokens(tokens) {
      await requireSecureStorage();
      await SecureStore.setItemAsync(key, JSON.stringify(tokens));
    },
    async clearTokens() {
      await requireSecureStorage();
      await SecureStore.deleteItemAsync(key);
    },
  };
}
