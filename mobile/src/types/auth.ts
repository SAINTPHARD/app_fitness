export type AuthStatus = 'restoring' | 'restoreFailed' | 'signedOut' | 'signedIn';

export interface LoginInput {
  readonly email: string;
  readonly password: string;
}

export interface RegistrationInput {
  readonly nome: string;
  readonly email: string;
  readonly senha: string;
}

export interface AuthContextValue {
  readonly status: AuthStatus;
  readonly restoreError: string | null;
  restoreSession(): Promise<void>;
  signIn(input: LoginInput): Promise<void>;
  signOut(): Promise<void>;
}

export interface AuthTokens {
  readonly accessToken: string;
  readonly refreshToken: string;
}

export interface CurrentUser {
  readonly id: number;
  readonly nome: string | null;
  readonly email: string;
  readonly metricas?: {
    readonly peso: number | null;
    readonly altura: number | null;
    readonly idade: number | null;
    readonly sexo: 'M' | 'F' | null;
    readonly objetivo: Objetivo | null;
  };
}

export type Objetivo = 'EMAGRECER' | 'MANTER' | 'HIPERTROFIA';
