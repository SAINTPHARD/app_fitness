import { useRef, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Keyboard } from 'react-native';
import { AuthButton, AuthField, AuthMessage, AuthScreen, isEmailAddress } from '../components/auth/AuthScreen';
import { appConfig } from '../config/environment';
import { useAuth } from '../contexts/AuthContext';
import { authErrorMessage } from '../services/auth';

export default function LoginRoute() {
  const { conta } = useLocalSearchParams<{ conta?: string }>();
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);

  async function submit() {
    if (submitting.current) return;
    if (!appConfig.isApiConfigured) return;
    if (!isEmailAddress(email)) {
      setError('Informe um e-mail válido.');
      return;
    }
    if (!password) {
      setError('Informe a senha.');
      return;
    }

    submitting.current = true;
    setBusy(true);
    setError(null);
    Keyboard.dismiss();
    try {
      await signIn({ email, password });
      setPassword('');
    } catch (failure) {
      setError(authErrorMessage(failure, 'login'));
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return (
    <AuthScreen title="Entrar">
      {conta === 'criada' ? <AuthMessage>Conta criada. Entre com seu e-mail e sua senha.</AuthMessage> : null}
      {!appConfig.isApiConfigured ? <AuthMessage alert>O servidor ainda não está configurado neste aplicativo.</AuthMessage> : null}
      <AuthField
        label="E-mail"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        keyboardType="email-address"
        editable={!busy}
      />
      <AuthField
        label="Senha"
        value={password}
        onChangeText={setPassword}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="current-password"
        secureTextEntry
        returnKeyType="done"
        onSubmitEditing={() => void submit()}
        editable={!busy}
      />
      {error ? <AuthMessage alert>{error}</AuthMessage> : null}
      <AuthButton label={busy ? 'Entrando…' : 'Entrar'} busy={busy} disabled={!appConfig.isApiConfigured} onPress={() => void submit()} />
      <AuthButton label="Criar conta" secondary disabled={busy} onPress={() => router.push('/cadastro')} />
    </AuthScreen>
  );
}
