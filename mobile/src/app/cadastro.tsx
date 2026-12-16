import { useRef, useState } from 'react';
import { router } from 'expo-router';
import { Keyboard } from 'react-native';
import { AuthButton, AuthField, AuthMessage, AuthScreen, isEmailAddress } from '../components/auth/AuthScreen';
import { appConfig } from '../config/environment';
import { authErrorMessage, registerAccount } from '../services/auth';

export default function RegistrationRoute() {
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);

  async function submit() {
    if (submitting.current) return;
    if (!appConfig.isApiConfigured) return;
    if (!nome.trim()) {
      setError('Informe seu nome.');
      return;
    }
    if (!isEmailAddress(email)) {
      setError('Informe um e-mail válido.');
      return;
    }
    if (nome.trim().length > 150 || email.trim().length > 150) {
      setError('Nome e e-mail devem ter até 150 caracteres cada.');
      return;
    }
    if (!senha.trim()) {
      setError('Informe a senha.');
      return;
    }
    if (senha !== confirmation) {
      setError('As senhas precisam ser iguais.');
      return;
    }

    submitting.current = true;
    setBusy(true);
    setError(null);
    Keyboard.dismiss();
    try {
      await registerAccount({ nome, email, senha });
      setSenha('');
      setConfirmation('');
      router.dismissTo({ pathname: '/login', params: { conta: 'criada' } });
    } catch (failure) {
      setError(authErrorMessage(failure, 'register'));
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return (
    <AuthScreen title="Criar conta">
      {!appConfig.isApiConfigured ? <AuthMessage alert>O servidor ainda não está configurado neste aplicativo.</AuthMessage> : null}
      <AuthField label="Nome" value={nome} onChangeText={setNome} autoComplete="name" autoCapitalize="words" editable={!busy} />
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
        value={senha}
        onChangeText={setSenha}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="new-password"
        secureTextEntry
        editable={!busy}
      />
      <AuthField
        label="Confirme a senha"
        value={confirmation}
        onChangeText={setConfirmation}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="new-password"
        secureTextEntry
        returnKeyType="done"
        onSubmitEditing={() => void submit()}
        editable={!busy}
      />
      {error ? <AuthMessage alert>{error}</AuthMessage> : null}
      <AuthButton label={busy ? 'Criando conta…' : 'Criar conta'} busy={busy} disabled={!appConfig.isApiConfigured} onPress={() => void submit()} />
      <AuthButton label="Voltar para entrar" secondary disabled={busy} onPress={() => router.dismissTo('/login')} />
    </AuthScreen>
  );
}
