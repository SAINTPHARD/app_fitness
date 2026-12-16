import { resolveAppConfig } from './environment';

describe('resolveAppConfig', () => {
  it('defaults to development and permits an unset local URL', () => {
    expect(resolveAppConfig({})).toEqual({
      appEnv: 'development',
      apiUrl: null,
      isApiConfigured: false,
    });
  });

  it('accepts a development URL from environment input', () => {
    expect(resolveAppConfig({
      appEnv: 'development',
      apiUrl: 'http://192.0.2.1:8080/',
    }).apiUrl).toBe('http://192.0.2.1:8080');
  });

  it('rejects unknown environment names', () => {
    expect(() => resolveAppConfig({ appEnv: 'staging' })).toThrow(/EXPO_PUBLIC_APP_ENV/);
  });

  it('rejects HTTP in production', () => {
    expect(() => resolveAppConfig({
      appEnv: 'production',
      apiUrl: 'http://api.example.invalid',
    })).toThrow(/HTTPS/);
  });

  it('requires an HTTPS URL in production', () => {
    expect(() => resolveAppConfig({ appEnv: 'production' })).toThrow(/required in production/);
    expect(resolveAppConfig({
      appEnv: 'production',
      apiUrl: 'https://api.example.invalid',
    }).isApiConfigured).toBe(true);
  });

  it.each(['?conta=teste', '#fragmento'])('rejects URL suffix %s', (suffix) => {
    expect(() => resolveAppConfig({ apiUrl: 'https://api.example.invalid' + suffix })).toThrow(/query or fragment/);
  });

  it('rejects malformed URLs and embedded credentials', () => {
    expect(() => resolveAppConfig({ apiUrl: 'not a URL' })).toThrow(/valid absolute URL/);
    expect(() => resolveAppConfig({
      appEnv: 'development',
      apiUrl: 'https://user:password@api.example.invalid',
    })).toThrow(/credentials/);
  });
});
