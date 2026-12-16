import { appConfig } from '../config/environment';
import type { AuthTokens, CurrentUser, LoginInput, RegistrationInput } from '../types/auth';
import { ApiError, apiClient } from './api';
import { assertApiConfigured, readAuthTokens } from './api/client';
import { requireSecureStorage } from './api/token-store';

export const currentUserQueryKey = ['auth', 'current-user'] as const;

export async function requestLogin(input: LoginInput): Promise<AuthTokens> {
  assertApiConfigured(appConfig);
  await requireSecureStorage();
  const response = await apiClient.publicClient.post<unknown>('/auth/login', {
    email: input.email.trim().toLowerCase(),
    password: input.password,
  });
  return readAuthTokens(response.data, '/auth/login');
}

export async function registerAccount(input: RegistrationInput): Promise<void> {
  assertApiConfigured(appConfig);
  await requireSecureStorage();
  await apiClient.publicClient.post('/usuarios', {
    nome: input.nome.trim(),
    email: input.email.trim().toLowerCase(),
    senha: input.senha,
  });
}

export async function getCurrentUser({ signal }: { signal?: AbortSignal } = {}): Promise<CurrentUser> {
  const { data } = await apiClient.get<unknown>('/usuarios/me', { signal });
  return parseCurrentUser(data, 'GET', '/usuarios/me');
}

export function parseCurrentUser(data: unknown, method: 'GET' | 'PUT', path: string): CurrentUser {
  if (data && typeof data === 'object' &&
      'id' in data && typeof data.id === 'number' &&
      'email' in data && typeof data.email === 'string' && data.email.trim()) {
    return {
      id: data.id,
      nome: 'nome' in data && typeof data.nome === 'string' ? data.nome : null,
      email: data.email,
      metricas: {
        peso: 'peso' in data ? finiteNumber(data.peso) : null,
        altura: 'altura' in data ? finiteNumber(data.altura) : null,
        idade: 'idade' in data ? finiteNumber(data.idade) : null,
        sexo: 'sexo' in data && (data.sexo === 'M' || data.sexo === 'F') ? data.sexo : null,
        objetivo: 'objetivo' in data && (data.objetivo === 'EMAGRECER' || data.objetivo === 'MANTER' ||
          data.objetivo === 'HIPERTROFIA') ? data.objetivo : null,
      },
    };
  }
  throw new ApiError('Resposta de perfil inválida.', null, 'INVALID_PROFILE_RESPONSE', method, path);
}

function finiteNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

export function authErrorMessage(
  error: unknown,
  action: 'login' | 'register' | 'restore' | 'logout' | 'profile' = 'restore',
): string {
  if (error instanceof ApiError) {
    if (error.code === 'API_NOT_CONFIGURED') {
      return 'O endereço do servidor não está configurado. Entre em contato com o suporte.';
    }
    if (error.code === 'SECURE_STORAGE_UNAVAILABLE') return error.message;
    if (error.code === 'SESSION_STORAGE_FAILED' || error.code === 'INVALID_STORED_SESSION') {
      return action === 'logout'
        ? 'Não foi possível remover a sessão do dispositivo. Tente sair novamente.'
        : 'Não foi possível acessar a sessão no dispositivo. Tente novamente.';
    }
    if (error.code === 'REQUEST_TIMEOUT') return 'O servidor demorou para responder. Tente novamente.';
    if (error.code === 'NETWORK_ERROR' || error.code === 'ERR_NETWORK') {
      return 'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.';
    }
    if (action === 'login' && error.status === 401) return 'E-mail ou senha incorretos.';
    if (action === 'register' && error.status === 409) return 'Já existe uma conta com este e-mail.';
    if (action === 'register' && error.status === 400) return 'Confira os dados do cadastro e tente novamente.';
  }
  const defaults = {
    login: 'Não foi possível entrar. Tente novamente.',
    register: 'Não foi possível criar a conta. Tente novamente.',
    restore: 'Não foi possível recuperar a sessão. Tente novamente.',
    logout: 'Não foi possível sair. Tente novamente.',
    profile: 'Não foi possível salvar seu perfil. Tente novamente.',
  };
  return defaults[action];
}
