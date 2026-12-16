import { useQueryClient } from '@tanstack/react-query';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { PropsWithChildren } from 'react';
import { appConfig } from '../config/environment';
import { ApiError, apiClient, setSessionExpiredCallback } from '../services/api';
import { authErrorMessage, currentUserQueryKey, getCurrentUser, requestLogin } from '../services/auth';
import type { AuthContextValue, AuthStatus, LoginInput } from '../types/auth';

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<AuthStatus>('restoring');
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const operationId = useRef(0);
  const pendingRemoval = useRef(false);
  const signingIn = useRef(false);
  const { session } = apiClient;
  const invalidateOperations = useCallback(() => { ++operationId.current; }, []);

  const setSignedOut = useCallback(() => {
    queryClient.clear();
    setRestoreError(null);
    setStatus('signedOut');
  }, [queryClient]);

  const confirmSession = useCallback(async (operation: number, generation: number) => {
    await queryClient.fetchQuery({
      queryKey: currentUserQueryKey,
      queryFn: getCurrentUser,
      // Uma única repetição cobre falhas transitórias durante a reativação
      // do serviço hospedado. Erros HTTP (401/403/500) não são repetidos.
      retry: (tentativas, error) => tentativas < 1 && error instanceof ApiError &&
        ['ERR_NETWORK', 'NETWORK_ERROR', 'REQUEST_TIMEOUT'].includes(error.code),
      retryDelay: 1500,
      staleTime: 0,
      networkMode: 'always',
    });
    session.assertCurrent(generation);
    if (operationId.current === operation) setStatus('signedIn');
  }, [queryClient, session]);

  const restoreSession = useCallback(async () => {
    const operation = ++operationId.current;
    setRestoreError(null);
    setStatus('restoring');
    try {
      if (pendingRemoval.current) {
        await session.endSession();
        if (operation !== operationId.current) return;
        pendingRemoval.current = false;
        setSignedOut();
        return;
      }

      if (!appConfig.isApiConfigured) {
        setSignedOut();
        return;
      }
      const generation = session.generation;
      const tokens = await session.readTokens(generation);
      if (operation !== operationId.current) return;
      if (!tokens) {
        setSignedOut();
        return;
      }
      await confirmSession(operation, generation);
    } catch (error) {
      if (operation !== operationId.current) return;
      setRestoreError(authErrorMessage(error, pendingRemoval.current ? 'logout' : 'restore'));
      setStatus('restoreFailed');
    }
  }, [confirmSession, session, setSignedOut]);

  useEffect(() => {
    let active = true;
    setSessionExpiredCallback((error) => {
      invalidateOperations();
      pendingRemoval.current = Boolean(error);
      setSignedOut();
      if (error) {
        setRestoreError(authErrorMessage(error, 'logout'));
        setStatus('restoreFailed');
      }
    });
    void Promise.resolve().then(() => {
      if (active) return restoreSession();
    });
    return () => {
      active = false;
      invalidateOperations();
      setSessionExpiredCallback(null);
    };
  }, [invalidateOperations, restoreSession, setSignedOut]);

  const signIn = useCallback(async (input: LoginInput) => {
    if (signingIn.current) return;
    signingIn.current = true;
    const operation = ++operationId.current;
    const generation = session.generation;
    try {
      const tokens = await requestLogin(input);
      if (operation !== operationId.current) return;
      queryClient.clear();
      const nextGeneration = await session.startSession(tokens, generation);
      if (operation !== operationId.current) return;
      setRestoreError(null);
      setStatus('restoring');
      try {
        await confirmSession(operation, nextGeneration);
      } catch (error) {
        if (operation !== operationId.current) return;
        setRestoreError(authErrorMessage(error, 'restore'));
        setStatus('restoreFailed');
      }
    } finally {
      signingIn.current = false;
    }
  }, [confirmSession, queryClient, session]);

  const signOut = useCallback(async () => {
    const operation = ++operationId.current;
    pendingRemoval.current = true;
    const removal = session.endSession();
    queryClient.clear();
    setRestoreError(null);
    setStatus('restoring');
    try {
      await removal;
      if (operation !== operationId.current) return;
      pendingRemoval.current = false;
      setSignedOut();
    } catch (error) {
      if (operation !== operationId.current) return;
      setRestoreError(authErrorMessage(error, 'logout'));
      setStatus('restoreFailed');
    }
  }, [queryClient, session, setSignedOut]);

  const value = useMemo<AuthContextValue>(
    () => ({ status, restoreError, restoreSession, signIn, signOut }),
    [status, restoreError, restoreSession, signIn, signOut],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used within AuthProvider.');
  return value;
}
