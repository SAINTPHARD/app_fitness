import { appConfig } from '../../config/environment';
import { createApiClient } from './client';

export const apiClient = createApiClient({ config: appConfig });
export { ApiError, formatApiErrorLog, toApiError } from './error';
export { setSessionExpiredCallback } from './session';
