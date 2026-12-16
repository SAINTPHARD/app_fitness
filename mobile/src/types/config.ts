export type AppEnvironment = 'development' | 'preview' | 'production';

export interface AppConfig {
  readonly appEnv: AppEnvironment;
  readonly apiUrl: string | null;
  readonly isApiConfigured: boolean;
}

export interface AppConfigInput {
  readonly appEnv?: string;
  readonly apiUrl?: string;
}
