import { create, isAxiosError } from 'axios';
import type { AxiosAdapter, InternalAxiosRequestConfig } from 'axios';
import type { AppConfig } from '../../types/config';
import type { AuthTokens } from '../../types/auth';
import { isDevelopmentBuild } from '../../utils/is-development';
import { ApiError, formatApiErrorLog, toApiError } from './error';
import { createSessionStore, notifySessionExpired } from './session';
import { createSecureTokenStore } from './token-store';
import type { TokenStore } from './token-store';

interface SessionRequest extends InternalAxiosRequestConfig {
  sessionGeneration?: number;
  sessionRetry?: boolean;
}

interface ApiClientOptions {
  readonly config: AppConfig;
  readonly tokenStore?: TokenStore;
  readonly requestRefresh?: (refreshToken: string) => Promise<unknown>;
  readonly onSessionExpired?: (error?: unknown) => void;
  readonly logError?: (line: string) => void;
  readonly logWarning?: (line: string) => void;
  readonly adapter?: AxiosAdapter;
}

// The hosted API can take about a minute to start after being idle.
const REQUEST_TIMEOUT_MS = 75_000;

export function assertApiConfigured(config: AppConfig, method = 'LOCAL', url = '/'): void {
  if (!config.apiUrl) {
    throw new ApiError('O endereço da API não está configurado.', null, 'API_NOT_CONFIGURED', method, url);
  }
}

export function readAuthTokens(response: unknown, path: '/auth/refresh' | '/auth/login'): AuthTokens {
  if (response && typeof response === 'object' &&
      'token' in response && typeof response.token === 'string' && response.token.trim() &&
      'refreshToken' in response && typeof response.refreshToken === 'string' && response.refreshToken.trim()) {
    return { accessToken: response.token, refreshToken: response.refreshToken };
  }
  const code = path === '/auth/refresh' ? 'INVALID_REFRESH_RESPONSE' : 'INVALID_LOGIN_RESPONSE';
  throw new ApiError('Resposta de autenticação inválida.', null, code, 'POST', path);
}

export function createApiClient(options: ApiClientOptions) {
  const session = createSessionStore(options.tokenStore ?? createSecureTokenStore(options.config.apiUrl));
  const onSessionExpired = options.onSessionExpired ?? notifySessionExpired;
  const logError = options.logError ?? ((line: string) => {
    if (options.config.appEnv === 'development' && isDevelopmentBuild()) console.error(line);
  });
  const logWarning = options.logWarning ?? ((line: string) => {
    if (options.config.appEnv === 'development' && isDevelopmentBuild()) console.warn(line);
  });
  function makeTransport() {
    return create({
      baseURL: options.config.apiUrl ?? undefined,
      timeout: REQUEST_TIMEOUT_MS,
      allowAbsoluteUrls: false,
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      adapter: options.adapter,
    });
  }
  const client = makeTransport();
  const publicClient = makeTransport();
  let refresh: { generation: number; operation: Promise<void> } | undefined;

  function checkRequest(config: InternalAxiosRequestConfig) {
    const url = config.url ?? '/';
    const method = config.method?.toUpperCase() ?? 'UNKNOWN';
    assertApiConfigured(options.config, method, '/');
    if (!url.startsWith('/') || url.startsWith('//') || url.includes('\\')) {
      throw new ApiError('Rota de API inválida.', null, 'INVALID_API_PATH', method, '/');
    }
    // Enforce the configured host even if a per-request baseURL is supplied by a caller.
    config.baseURL = options.config.apiUrl ?? undefined;
    config.allowAbsoluteUrls = false;
    return config;
  }

  function rejectRequest(error: unknown): never {
    const normalized = toApiError(error);
    const fotoPerfilAusente = normalized.status === 404 && normalized.method === 'GET' &&
      normalized.url.replace(/\/+$/, '') === '/usuarios/me/foto';
    if (!fotoPerfilAusente && normalized.code !== 'ERR_CANCELED' && normalized.code !== 'SESSION_CHANGED') {
      if (['ERR_NETWORK', 'NETWORK_ERROR', 'REQUEST_TIMEOUT'].includes(normalized.code)) {
        logWarning(formatApiErrorLog(normalized, 'NETWORK'));
      } else {
        logError(formatApiErrorLog(normalized));
      }
    }
    throw normalized;
  }

  publicClient.interceptors.request.use((config) => {
    checkRequest(config);
    config.headers.delete('Authorization');
    delete config.auth;
    return config;
  });
  publicClient.interceptors.response.use(undefined, rejectRequest);

  async function invalidateSession(generation: number): Promise<void> {
    if (generation !== session.generation) return;
    const invalidation = session.endSession(generation);
    const current = session.generation;
    try {
      await invalidation;
    } catch (error) {
      if (current === session.generation) onSessionExpired(error);
      throw error;
    }
    if (current === session.generation) onSessionExpired();
  }

  function refreshOnce(generation: number, refreshToken: string): Promise<void> {
    if (refresh?.generation === generation) return refresh.operation;
    const operation = (async () => {
      let response: unknown;
      try {
        response = options.requestRefresh
          ? await options.requestRefresh(refreshToken)
          : (await publicClient.post('/auth/refresh', { refreshToken })).data;
      } catch (error) {
        const apiError = toApiError(error);
        if (apiError.status === 401) await invalidateSession(generation);
        throw apiError;
      }
      await session.updateTokens(readAuthTokens(response, '/auth/refresh'), generation);
    })().finally(() => {
      if (refresh?.operation === operation) refresh = undefined;
    });
    refresh = { generation, operation };
    return operation;
  }

  client.interceptors.request.use(async (request: SessionRequest) => {
    checkRequest(request);
    const generation = request.sessionGeneration ?? session.generation;
    const tokens = await session.readTokens(generation);
    if (!tokens) {
      throw new ApiError('Entre para continuar.', 401, 'SESSION_REQUIRED', 'LOCAL', '/session');
    }
    request.sessionGeneration = generation;
    request.headers.set('Authorization', `Bearer ${tokens.accessToken}`);
    delete request.auth;
    return request;
  });

  client.interceptors.response.use((response) => {
    const { sessionGeneration } = response.config as SessionRequest;
    if (sessionGeneration !== undefined) session.assertCurrent(sessionGeneration);
    return response;
  }, async (value: unknown) => {
    const error = isAxiosError(value) ? value : null;
    const request = error?.config as SessionRequest | undefined;
    const generation = request?.sessionGeneration;

    if (generation !== undefined) session.assertCurrent(generation);
    if (error?.response?.status !== 401 || generation === undefined ||
        !request || request.sessionRetry || request.signal?.aborted) {
      return rejectRequest(value);
    }

    let tokens: AuthTokens | null;
    try {
      tokens = await session.readTokens(generation);
    } catch (storageError) {
      return rejectRequest(storageError);
    }
    if (!tokens) return rejectRequest(value);

    const usedCurrentToken = request.headers.get('Authorization') === `Bearer ${tokens.accessToken}`;
    if (usedCurrentToken) {
      try {
        await refreshOnce(generation, tokens.refreshToken);
      } catch (refreshError) {
        // The public transport logs its own HTTP/network failures.
        const normalized = toApiError(refreshError);
        if (options.requestRefresh || normalized.method === 'LOCAL' ||
            normalized.code === 'INVALID_REFRESH_RESPONSE') return rejectRequest(normalized);
        throw normalized;
      }
    }

    session.assertCurrent(generation);
    request.sessionRetry = true;
    return client.request(request);
  });

  return Object.assign(client, { publicClient, session });
}
