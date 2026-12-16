import NetInfo from '@react-native-community/netinfo';
import { QueryClientProvider, onlineManager } from '@tanstack/react-query';
import React, { useEffect, useState } from 'react';
import type { PropsWithChildren } from 'react';
import { AuthProvider } from '../contexts/AuthContext';
import { createAppQueryClient } from '../services/query-client';

export function AppProviders({ children }: PropsWithChildren) {
  const [queryClient] = useState(createAppQueryClient);

  useEffect(() => onlineManager.setEventListener((setOnline) =>
    NetInfo.addEventListener((state) => {
      setOnline(Boolean(state.isConnected) && state.isInternetReachable !== false);
    }),
  ), []);

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>{children}</AuthProvider>
    </QueryClientProvider>
  );
}
