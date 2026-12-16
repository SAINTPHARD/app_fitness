import type { AppConfig, AppConfigInput, AppEnvironment } from '../types/config';

const validEnvironments: readonly AppEnvironment[] = ['development', 'preview', 'production'];

export function resolveAppConfig(input: AppConfigInput): AppConfig {
  const value = input.appEnv?.trim() || 'development';
  if (!validEnvironments.includes(value as AppEnvironment)) {
    throw new Error('EXPO_PUBLIC_APP_ENV must be development, preview, or production.');
  }

  const appEnv = value as AppEnvironment;
  const apiValue = input.apiUrl?.trim() ?? '';
  let apiUrl: string | null = null;

  if (apiValue) {
    let parsed: URL;
    try {
      parsed = new URL(apiValue);
    } catch {
      throw new Error('EXPO_PUBLIC_API_URL must be a valid absolute URL.');
    }

    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      throw new Error('EXPO_PUBLIC_API_URL must use HTTP or HTTPS.');
    }
    if (parsed.username || parsed.password) {
      throw new Error('EXPO_PUBLIC_API_URL must not include credentials.');
    }
    if (appEnv !== 'development' && parsed.protocol !== 'https:') {
      throw new Error('EXPO_PUBLIC_API_URL must use HTTPS outside development.');
    }
    if (apiValue.includes('?') || apiValue.includes('#')) {
      throw new Error('EXPO_PUBLIC_API_URL must not include a query or fragment.');
    }
    apiUrl = parsed.toString().replace(/\/+$/, '');
  } else if (appEnv === 'production') {
    throw new Error('EXPO_PUBLIC_API_URL is required in production.');
  }

  return Object.freeze({ appEnv, apiUrl, isApiConfigured: apiUrl !== null });
}

export const appConfig = resolveAppConfig({
  appEnv: process.env.EXPO_PUBLIC_APP_ENV,
  apiUrl: process.env.EXPO_PUBLIC_API_URL,
});
