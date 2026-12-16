import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../contexts/AuthContext';
import { currentUserQueryKey, getCurrentUser } from '../services/auth';

export function useCurrentUser() {
  const { status } = useAuth();
  return useQuery({
    queryKey: currentUserQueryKey,
    queryFn: getCurrentUser,
    enabled: status === 'signedIn',
  });
}
