import { useState } from 'react';
import { Redirect } from 'expo-router';
import { AuthButton, AuthMessage, AuthScreen } from '../components/auth/AuthScreen';
import { useAuth } from '../contexts/AuthContext';
import { perfilCompleto } from '../features/onboarding/model';
import { useCurrentUser } from '../hooks/useCurrentUser';
import { authErrorMessage } from '../services/auth';

export default function IndexRoute() {
  const { status, restoreError, restoreSession, signOut } = useAuth();
  const user = useCurrentUser();
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const [isLeaving, setIsLeaving] = useState(false);

  async function leaveSession() {
    setLogoutError(null);
    setIsLeaving(true);
    try {
      await signOut();
    } catch (error) {
      setLogoutError(authErrorMessage(error, 'logout'));
    } finally {
      setIsLeaving(false);
    }
  }

  if (status === 'signedIn' && user.data) {
    return <Redirect href={perfilCompleto(user.data) ? '/inicio' : '/onboarding'} />;
  }
  if (status === 'signedOut') return <Redirect href="/boas-vindas" />;

  if (status === 'restoring' || (status === 'signedIn' && user.isPending && !user.isPaused)) {
    return <AuthScreen title="Verificando sua sessão" description="Aguarde um instante." />;
  }

  return (
    <AuthScreen title="Não foi possível recuperar a sessão">
      <AuthMessage alert>{logoutError ?? restoreError ?? (user.isPaused ? 'Sem conexão. Verifique a rede e tente novamente.' : 'Tente novamente para acessar sua conta.')}</AuthMessage>
      <AuthButton label="Tentar novamente" disabled={isLeaving} onPress={() => {
        setLogoutError(null);
        void restoreSession();
      }} />
      <AuthButton label="Encerrar sessão neste dispositivo" secondary busy={isLeaving} onPress={() => void leaveSession()} />
    </AuthScreen>
  );
}
