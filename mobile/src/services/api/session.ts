import type { AuthTokens } from '../../types/auth';
import { ApiError } from './error';
import type { TokenStore } from './token-store';

let onSessionExpired: ((error?: unknown) => void) | null = null;

export function setSessionExpiredCallback(callback: typeof onSessionExpired): void {
  onSessionExpired = callback;
}

export function notifySessionExpired(error?: unknown): void {
  onSessionExpired?.(error);
}

export function staleSessionError() {
  return new ApiError('A sessão mudou durante a solicitação.', null, 'SESSION_CHANGED', 'LOCAL', '/session');
}

export function createSessionStore(store: TokenStore) {
  let generation = 0;
  let allowRead = true;
  let pending = Promise.resolve();

  function serialize<T>(operation: () => Promise<T>): Promise<T> {
    const result = pending.then(async () => {
      try {
        return await operation();
      } catch (error) {
        if (error instanceof ApiError) throw error;
        throw new ApiError('Não foi possível acessar a sessão local.', null, 'SESSION_STORAGE_FAILED', 'LOCAL', '/session');
      }
    });
    pending = result.then(() => undefined, () => undefined);
    return result;
  }

  function assertCurrent(expected: number): void {
    if (expected !== generation) throw staleSessionError();
  }

  return {
    get generation() { return generation; },
    assertCurrent,
    readTokens(expected = generation) {
      return serialize(async () => {
        assertCurrent(expected);
        const tokens = allowRead ? await store.getTokens() : null;
        assertCurrent(expected);
        return tokens;
      });
    },
    updateTokens(tokens: AuthTokens, expected: number) {
      return serialize(async () => {
        assertCurrent(expected);
        await store.saveTokens(tokens);
        assertCurrent(expected);
      });
    },
    startSession(tokens: AuthTokens, expected = generation) {
      assertCurrent(expected);
      const next = ++generation;
      allowRead = false;
      return serialize(async () => {
        assertCurrent(next);
        await store.saveTokens(tokens);
        assertCurrent(next);
        allowRead = true;
        return next;
      });
    },
    endSession(expected = generation) {
      assertCurrent(expected);
      ++generation;
      allowRead = false;
      return serialize(() => store.clearTokens());
    },
  };
}
