import { AxiosError, AxiosHeaders } from 'axios';
import type { AxiosAdapter, InternalAxiosRequestConfig } from 'axios';
import type { AuthTokens } from '../../types/auth';
import { createApiClient } from './client';
import { formatApiErrorLog, toApiError } from './error';
import type { TokenStore } from './token-store';

const appConfig = {
  appEnv: 'development' as const,
  apiUrl: 'https://api.example.invalid',
  isApiConfigured: true,
};

const initialTokens: AuthTokens = {
  accessToken: 'old-access-token',
  refreshToken: 'old-refresh-token',
};
const renewedTokens: AuthTokens = {
  accessToken: 'new-access-token',
  refreshToken: 'new-refresh-token',
};
const refreshResponse = {
  token: renewedTokens.accessToken,
  refreshToken: renewedTokens.refreshToken,
  email: 'pessoa@example.invalid',
};

function httpError(config: InternalAxiosRequestConfig, status: number): AxiosError {
  return new AxiosError('API error', 'ERR_BAD_REQUEST', config, undefined, {
    data: { message: 'API error' },
    status,
    statusText: String(status),
    headers: {},
    config,
  });
}

function refreshError(status: number): AxiosError {
  return httpError({ url: '/auth/refresh', method: 'post', headers: new AxiosHeaders() }, status);
}

function ok(config: InternalAxiosRequestConfig) {
  return { data: { ok: true }, status: 200, statusText: 'OK', headers: {}, config };
}

function createStore() {
  let tokens: AuthTokens | null = initialTokens;
  const store: TokenStore = {
    getTokens: jest.fn(async () => tokens),
    saveTokens: jest.fn(async (next: AuthTokens) => { tokens = next; }),
    clearTokens: jest.fn(async () => { tokens = null; }),
  };
  return { store, currentTokens: () => tokens };
}

function gate() {
  let open: () => void = () => undefined;
  const held = new Promise<void>((resolve) => { open = resolve; });
  return { held, open };
}

describe('API client session recovery', () => {
  it('injects the access token and retries once with renewed tokens', async () => {
    const { store } = createStore();
    const authorizationHeaders: unknown[] = [];
    const adapter: AxiosAdapter = async (config) => {
      authorizationHeaders.push(config.headers.get('Authorization'));
      if (authorizationHeaders.length === 1) throw httpError(config, 401);
      return ok(config);
    };
    const requestRefresh = jest.fn(async () => refreshResponse);
    const client = createApiClient({ config: appConfig, tokenStore: store, adapter, requestRefresh, logError: jest.fn() });

    await expect(client.get('/usuarios/me')).resolves.toMatchObject({ data: { ok: true } });
    expect(authorizationHeaders).toEqual(['Bearer old-access-token', 'Bearer new-access-token']);
    expect(requestRefresh).toHaveBeenCalledWith(initialTokens.refreshToken);
    expect(store.saveTokens).toHaveBeenCalledWith(renewedTokens);
  });

  it('shares one refresh across overlapping protected requests', async () => {
    const { store } = createStore();
    const refreshStarted = gate();
    const oldRequestsArrived = gate();
    const releaseRefresh = gate();
    let oldRequests = 0;
    const adapter: AxiosAdapter = async (config) => {
      if (config.headers.get('Authorization') === 'Bearer old-access-token') {
        oldRequests += 1;
        if (oldRequests === 2) oldRequestsArrived.open();
        throw httpError(config, 401);
      }
      expect(config.headers.get('Authorization')).toBe('Bearer new-access-token');
      return ok(config);
    };
    const requestRefresh = jest.fn(async () => {
      refreshStarted.open();
      await releaseRefresh.held;
      return refreshResponse;
    });
    const client = createApiClient({ config: appConfig, tokenStore: store, adapter, requestRefresh, logError: jest.fn() });

    const requests = Promise.all([client.get('/usuarios/me'), client.get('/usuarios/me/metas')]);
    await Promise.all([refreshStarted.held, oldRequestsArrived.held]);
    releaseRefresh.open();

    await expect(requests).resolves.toHaveLength(2);
    expect(requestRefresh).toHaveBeenCalledTimes(1);
    expect(store.saveTokens).toHaveBeenCalledTimes(1);
  });

  it('uses the renewed token when an earlier request returns 401 late', async () => {
    const { store } = createStore();
    const oldRequestStarted = gate();
    const releaseOldRequest = gate();
    const adapter: AxiosAdapter = async (config) => {
      if (config.headers.get('Authorization') !== 'Bearer old-access-token') return ok(config);
      if (config.url === '/usuarios/me/metas') {
        oldRequestStarted.open();
        await releaseOldRequest.held;
      }
      throw httpError(config, 401);
    };
    const requestRefresh = jest.fn(async () => refreshResponse);
    const client = createApiClient({ config: appConfig, tokenStore: store, adapter, requestRefresh, logError: jest.fn() });

    const delayed = client.get('/usuarios/me/metas');
    await oldRequestStarted.held;
    await expect(client.get('/usuarios/me')).resolves.toMatchObject({ status: 200 });
    releaseOldRequest.open();

    await expect(delayed).resolves.toMatchObject({ status: 200 });
    expect(requestRefresh).toHaveBeenCalledTimes(1);
  });

  it('does not refresh again or log twice when the replay also returns 401', async () => {
    const { store } = createStore();
    const adapter = jest.fn(async (config: InternalAxiosRequestConfig) => { throw httpError(config, 401); });
    const requestRefresh = jest.fn(async () => refreshResponse);
    const logError = jest.fn();
    const client = createApiClient({ config: appConfig, tokenStore: store, adapter, requestRefresh, logError });

    await expect(client.get('/usuarios/me')).rejects.toMatchObject({ name: 'ApiError', status: 401 });
    expect(requestRefresh).toHaveBeenCalledTimes(1);
    expect(adapter).toHaveBeenCalledTimes(2);
    expect(logError).toHaveBeenCalledTimes(1);
  });

  it('clears tokens and signals expiry when the refresh endpoint returns 401', async () => {
    const { store, currentTokens } = createStore();
    const adapter: AxiosAdapter = async (config) => { throw httpError(config, 401); };
    const onSessionExpired = jest.fn();
    const client = createApiClient({
      config: appConfig, tokenStore: store, adapter, onSessionExpired, logError: jest.fn(),
      requestRefresh: async () => { throw refreshError(401); },
    });

    await expect(client.get('/usuarios/me')).rejects.toMatchObject({ name: 'ApiError', status: 401 });
    expect(store.clearTokens).toHaveBeenCalledTimes(1);
    expect(currentTokens()).toBeNull();
    expect(onSessionExpired).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['timeout', new AxiosError('timeout', 'ECONNABORTED'), { code: 'REQUEST_TIMEOUT', status: null }],
    ['network failure', new AxiosError('network error', 'ERR_NETWORK'), { status: null }],
    ['server failure', refreshError(503), { status: 503 }],
  ] as const)('preserves tokens when refresh encounters %s', async (_kind, error, expected) => {
    const { store, currentTokens } = createStore();
    const adapter: AxiosAdapter = async (config) => { throw httpError(config, 401); };
    const onSessionExpired = jest.fn();
    const client = createApiClient({
      config: appConfig, tokenStore: store, adapter, onSessionExpired, logError: jest.fn(),
      requestRefresh: async () => { throw error; },
    });

    await expect(client.get('/usuarios/me')).rejects.toMatchObject(expected);
    expect(store.clearTokens).not.toHaveBeenCalled();
    expect(onSessionExpired).not.toHaveBeenCalled();
    expect(currentTokens()).toEqual(initialTokens);
  });

  it('logs network failures as development warnings instead of console errors', async () => {
    const { store } = createStore();
    const adapter: AxiosAdapter = async (config) => { throw new AxiosError('Network Error', 'ERR_NETWORK', config); };
    const logError = jest.fn();
    const logWarning = jest.fn();
    const client = createApiClient({ config: appConfig, tokenStore: store, adapter, logError, logWarning });

    await expect(client.get('/usuarios/me')).rejects.toMatchObject({ code: 'ERR_NETWORK' });
    expect(logWarning).toHaveBeenCalledWith('[API NETWORK] GET /usuarios/me -> ERR_NETWORK');
    expect(logError).not.toHaveBeenCalled();
  });

  it('does not replace stored tokens after a malformed refresh response', async () => {
    const { store, currentTokens } = createStore();
    const adapter: AxiosAdapter = async (config) => { throw httpError(config, 401); };
    const onSessionExpired = jest.fn();
    const client = createApiClient({
      config: appConfig, tokenStore: store, adapter, onSessionExpired, logError: jest.fn(),
      requestRefresh: async () => ({ token: 'partial-access-token' }),
    });

    await expect(client.get('/usuarios/me')).rejects.toMatchObject({ name: 'ApiError' });
    expect(store.saveTokens).not.toHaveBeenCalled();
    expect(store.clearTokens).not.toHaveBeenCalled();
    expect(onSessionExpired).not.toHaveBeenCalled();
    expect(currentTokens()).toEqual(initialTokens);
  });

  it.each(['logout', 'new login'] as const)('ignores refresh completion after %s', async (change) => {
    const { store, currentTokens } = createStore();
    const refreshStarted = gate();
    const releaseRefresh = gate();
    const adapter = jest.fn(async (config: InternalAxiosRequestConfig) => { throw httpError(config, 401); });
    const onSessionExpired = jest.fn();
    const requestRefresh = async () => {
      refreshStarted.open();
      await releaseRefresh.held;
      return refreshResponse;
    };
    const client = createApiClient({ config: appConfig, tokenStore: store, adapter, requestRefresh, onSessionExpired, logError: jest.fn() });

    const pending = expect(client.get('/usuarios/me')).rejects.toMatchObject({ name: 'ApiError' });
    await refreshStarted.held;
    const otherTokens = { accessToken: 'other-access-token', refreshToken: 'other-refresh-token' };
    if (change === 'logout') await client.session.endSession();
    else await client.session.startSession(otherTokens);
    releaseRefresh.open();

    await pending;
    expect(currentTokens()).toEqual(change === 'logout' ? null : otherTokens);
    expect(store.saveTokens).not.toHaveBeenCalledWith(renewedTokens);
    expect(adapter).toHaveBeenCalledTimes(1);
    expect(onSessionExpired).not.toHaveBeenCalled();
  });
});

describe('API transport and errors', () => {
  it('fails without dispatching requests or reading tokens when the API URL is missing', async () => {
    const { store } = createStore();
    const config = { ...appConfig, apiUrl: null, isApiConfigured: false };
    const adapter = jest.fn(async (request: InternalAxiosRequestConfig) => ok(request));
    const requestRefresh = jest.fn(async () => refreshResponse);
    const client = createApiClient({ config, tokenStore: store, adapter, requestRefresh, logError: jest.fn() });

    await expect(client.get('/usuarios/me')).rejects.toMatchObject({ code: 'API_NOT_CONFIGURED' });
    await expect(client.publicClient.post('/auth/login')).rejects.toMatchObject({ code: 'API_NOT_CONFIGURED' });
    expect(store.getTokens).not.toHaveBeenCalled();
    expect(adapter).not.toHaveBeenCalled();
    expect(requestRefresh).not.toHaveBeenCalled();
  });

  it('does not attach credentials or refresh when a public request receives 401', async () => {
    const { store } = createStore();
    const adapter = jest.fn(async (config: InternalAxiosRequestConfig) => {
      expect(config.headers.has('Authorization')).toBe(false);
      expect(config.timeout).toBe(75_000);
      throw httpError(config, 401);
    });
    const requestRefresh = jest.fn(async () => refreshResponse);
    const client = createApiClient({ config: appConfig, tokenStore: store, adapter, requestRefresh, logError: jest.fn() });

    await expect(client.publicClient.post('/auth/login')).rejects.toMatchObject({ status: 401 });
    expect(store.getTokens).not.toHaveBeenCalled();
    expect(adapter).toHaveBeenCalledTimes(1);
    expect(requestRefresh).not.toHaveBeenCalled();
  });

  it('does not refresh when a protected request receives 403', async () => {
    const { store } = createStore();
    const adapter: AxiosAdapter = async (config) => { throw httpError(config, 403); };
    const requestRefresh = jest.fn(async () => refreshResponse);
    const client = createApiClient({ config: appConfig, tokenStore: store, adapter, requestRefresh, logError: jest.fn() });

    await expect(client.get('/usuarios/me')).rejects.toMatchObject({ status: 403 });
    expect(requestRefresh).not.toHaveBeenCalled();
    expect(store.clearTokens).not.toHaveBeenCalled();
  });

  it.each(['ECONNABORTED', 'ETIMEDOUT'])('normalizes Axios timeout code %s', (code) => {
    const error = toApiError(new AxiosError('timeout', code));
    expect(error).toMatchObject({ name: 'ApiError', status: null, code: 'REQUEST_TIMEOUT' });
  });

  it('omits headers, query values, and error bodies from API logs', () => {
    const config = {
      url: '/usuarios/me?access_token=secret-query',
      method: 'get',
      headers: new AxiosHeaders({ Authorization: 'Bearer secret-header' }),
    } as InternalAxiosRequestConfig;
    const value = httpError(config, 401);
    if (value.response) value.response.data = { message: 'secret-body' };
    const error = toApiError(value);
    const log = formatApiErrorLog(error);

    expect(error).toMatchObject({ name: 'ApiError', status: 401 });
    expect(log).toContain('/usuarios/me');
    expect(log).not.toContain('secret-');
  });

  it('keeps 404 distinct from an empty collection', () => {
    const config = { url: '/usuarios/123', method: 'get', headers: new AxiosHeaders() } as InternalAxiosRequestConfig;
    expect(toApiError(httpError(config, 404)).status).toBe(404);
  });
});
