export interface ApiErrorShape {
  readonly name: 'ApiError';
  readonly message: string;
  readonly status: number | null;
  readonly code: string;
  readonly method: string;
  readonly url: string;
}
