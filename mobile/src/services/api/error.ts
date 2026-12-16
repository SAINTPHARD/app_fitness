import { isAxiosError } from 'axios';
import type { ApiErrorShape } from '../../types/api';

export class ApiError extends Error implements ApiErrorShape {
  override readonly name = 'ApiError' as const;

  constructor(
    message: string,
    readonly status: number | null,
    readonly code: string,
    readonly method: string,
    readonly url: string,
  ) {
    super(message);
  }
}

export function toApiError(value: unknown): ApiError {
  if (value instanceof ApiError) return value;

  const error = isAxiosError(value) ? value : null;
  const status = error?.response?.status ?? null;
  const method = error?.config?.method?.toUpperCase() ?? 'UNKNOWN';
  const rawUrl = error?.config?.url ?? '';
  const url = rawUrl.startsWith('/') && !rawUrl.startsWith('//')
    ? rawUrl.split(/[?#]/)[0]?.replace(/[\r\n]/g, '') || '/'
    : '/';
  if (error?.code === 'ECONNABORTED' || error?.code === 'ETIMEDOUT') {
    return new ApiError('A API demorou para responder.', null, 'REQUEST_TIMEOUT', method, url);
  }

  const code = status !== null ? `HTTP_${status}` : error?.code ?? 'NETWORK_ERROR';
  const message = status === null
    ? 'Não foi possível conectar à API.'
    : `A solicitação falhou (HTTP ${status}).`;
  return new ApiError(message, status, code, method, url);
}

export function formatApiErrorLog(error: ApiError, kind: 'ERROR' | 'NETWORK' = 'ERROR'): string {
	return `[API ${kind}] ${error.method} ${error.url} -> ${error.status ?? error.code}`;
}
