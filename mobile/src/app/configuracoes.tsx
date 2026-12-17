import { useState } from 'react';
import { Link } from 'expo-router';
import { Alert, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { ArrowRight, Check, Download, LockKeyhole, LogOut, ShieldCheck } from 'lucide-react-native';
import { useAuth } from '../contexts/AuthContext';
import { AuthButton, AuthField, AuthMessage } from '../components/auth/AuthScreen';
import { CartaoMobile, PainelMobile } from '../components/dashboard/PainelMobile';
import { useTheme } from '../contexts/ThemeContext';
import { alterarSenha, excluirConta } from '../services/account-security';
import type { ThemePreference } from '../types/theme';

const temas: [ThemePreference, string][] = [['system', 'Seguir o sistema'], ['light', 'Claro'], ['dark', 'Escuro']];

export default function Configuracoes() {
  const { preference, setPreference, palette } = useTheme();
  const { signOut } = useAuth();
  const [erro, setErro] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [senhaAtual, setSenhaAtual] = useState('');
  const [novaSenha, setNovaSenha] = useState('');
  const [confirmacaoSenha, setConfirmacaoSenha] = useState('');
  const [senhaErro, setSenhaErro] = useState<string | null>(null);
  const [senhaSucesso, setSenhaSucesso] = useState(false);
  const [senhaBusy, setSenhaBusy] = useState(false);
  const [excluirBusy, setExcluirBusy] = useState(false);

  function abrirPrivacidade() {
    void Linking.openURL('https://app-fitness-murex.vercel.app/privacidade').catch(() => {
      Alert.alert('Privacidade', 'Não foi possível abrir a política. Tente novamente.');
    });
  }

  function confirmarSaida() {
    Alert.alert('Sair da conta?', 'Você precisará entrar novamente para acessar seus dados.', [
      { text: 'Continuar conectado', style: 'cancel' },
      { text: 'Sair', style: 'destructive', onPress: () => void signOut() },
    ]);
  }

  async function mudar(tema: ThemePreference) {
    setErro(false);
    setSalvando(true);
    try { await setPreference(tema); }
    catch { setErro(true); }
    finally { setSalvando(false); }
  }

  async function salvarNovaSenha() {
    setSenhaErro(null);
    setSenhaSucesso(false);
    if (!senhaAtual) return setSenhaErro('Informe sua senha atual.');
    if (novaSenha.length < 8) return setSenhaErro('A nova senha precisa ter pelo menos 8 caracteres.');
    if (novaSenha.length > 72) return setSenhaErro('A nova senha pode ter no máximo 72 caracteres.');
    if (novaSenha !== confirmacaoSenha) return setSenhaErro('A confirmação não corresponde à nova senha.');
    setSenhaBusy(true);
    try {
      await alterarSenha(senhaAtual, novaSenha);
      setSenhaAtual('');
      setNovaSenha('');
      setConfirmacaoSenha('');
      setSenhaSucesso(true);
    } catch {
      setSenhaErro('Não foi possível alterar a senha. Confira a senha atual e tente novamente.');
    } finally {
      setSenhaBusy(false);
    }
  }

  function confirmarExclusao() {
    if (!senhaAtual) {
      setSenhaErro('Informe sua senha atual antes de excluir a conta.');
      return;
    }
    Alert.alert('Excluir conta?', 'Esta ação é permanente e remove o acesso à sua conta. Confirme para continuar.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Excluir conta', style: 'destructive', onPress: () => void executarExclusao() },
    ]);
  }

  async function executarExclusao() {
    setSenhaErro(null);
    setExcluirBusy(true);
    try {
      await excluirConta(senhaAtual);
      await signOut();
    } catch {
      setSenhaErro('Não foi possível excluir a conta. Confira a senha e tente novamente.');
    } finally {
      setExcluirBusy(false);
    }
  }

  return <PainelMobile><CartaoMobile titulo="Aparência">
    {temas.map(([tema, rotulo]) => {
      const selecionado = preference === tema;
      return <Pressable key={tema} accessibilityRole="radio" accessibilityState={{ checked: selecionado, disabled: salvando }}
        disabled={salvando} onPress={() => void mudar(tema)} style={[styles.opcao, {
          borderColor: selecionado ? palette.primaryPressed : palette.textSecondary,
          backgroundColor: selecionado ? palette.primary : palette.surface,
        }]}>
        <View style={styles.opcaoConteudo}>{selecionado ? <Check size={17} color={palette.primaryContent} /> : null}
          <Text style={{ color: selecionado ? palette.primaryContent : palette.textPrimary, fontWeight: '600' }}>{rotulo}</Text></View>
      </Pressable>;
    })}
    {erro ? <AuthMessage alert>Não foi possível salvar o tema. Tente novamente.</AuthMessage> : null}
  </CartaoMobile>

  <CartaoMobile titulo="Segurança da conta">
    <Pressable accessibilityRole="link" onPress={abrirPrivacidade}
      style={[styles.linkSeguranca, { borderColor: palette.border, backgroundColor: palette.surfaceMuted }]}>
      <ShieldCheck size={19} color={palette.primary} />
      <Text style={[styles.linkTexto, { color: palette.textPrimary }]}>Política de Privacidade</Text>
      <ArrowRight size={17} color={palette.primary} />
    </Pressable>
    <View style={[styles.avisoSeguranca, { backgroundColor: palette.surfaceMuted, borderColor: palette.border }]}>
      <View style={styles.linhaSeguranca}><ShieldCheck size={19} color={palette.primary} /><Text style={[styles.textoInfoSeguranca, { color: palette.textPrimary }]}>O acesso à sua conta e às suas fotos exige uma sessão autenticada.</Text></View>
      <View style={styles.linhaSeguranca}><LockKeyhole size={19} color={palette.primary} /><Text style={[styles.textoInfoSeguranca, { color: palette.textPrimary }]}>A senha é protegida no servidor e não é exibida pelo aplicativo.</Text></View>
      <Text style={[styles.aviso, { color: palette.textSecondary }]}>Para trocar a senha, informe a atual e escolha outra com 8 a 72 caracteres. A exclusão da conta também exige a senha atual e é permanente.</Text>
    </View>
    <AuthField label="Senha atual" value={senhaAtual} onChangeText={setSenhaAtual} secureTextEntry autoCapitalize="none" />
    <AuthField label="Nova senha" value={novaSenha} onChangeText={setNovaSenha} secureTextEntry autoCapitalize="none" maxLength={72} />
    <AuthField label="Confirmar nova senha" value={confirmacaoSenha} onChangeText={setConfirmacaoSenha} secureTextEntry autoCapitalize="none" maxLength={72} />
    {senhaErro ? <AuthMessage alert>{senhaErro}</AuthMessage> : null}
    {senhaSucesso ? <AuthMessage>Senha alterada com sucesso.</AuthMessage> : null}
    <AuthButton label="Alterar senha" onPress={() => void salvarNovaSenha()} busy={senhaBusy} />
    <Link href="/relatorios" asChild>
      <Pressable accessibilityRole="link" style={StyleSheet.flatten([styles.linkSeguranca, { borderColor: palette.border, backgroundColor: palette.surfaceMuted }])}>
        <ShieldCheck size={19} color={palette.primary} />
        <Text style={[styles.linkTexto, { color: palette.textPrimary }]}>Exportar meus dados em CSV ou PDF</Text>
        <Download size={18} color={palette.primary} />
      </Pressable>
    </Link>
    <Text style={[styles.aviso, { color: palette.textSecondary }]}>A exclusão da conta exige a senha atual e uma confirmação adicional. Essa ação não pode ser desfeita.</Text>
    <Pressable accessibilityRole="button" accessibilityState={{ busy: excluirBusy, disabled: excluirBusy }} disabled={excluirBusy} onPress={confirmarExclusao}
      style={[styles.excluir, { backgroundColor: '#dc2626', opacity: excluirBusy ? 0.65 : 1 }]}>
      <Text style={styles.excluirTexto}>{excluirBusy ? 'Excluindo conta…' : 'Excluir conta e dados'}</Text>
    </Pressable>
    <Pressable accessibilityRole="button" onPress={confirmarSaida} style={[styles.sair, { borderColor: palette.border }]}>
      <LogOut size={18} color={palette.textSecondary} />
      <Text style={[styles.sairTexto, { color: palette.textSecondary }]}>Sair da conta</Text>
      <ArrowRight size={17} color={palette.textSecondary} />
    </Pressable>
  </CartaoMobile></PainelMobile>;
}

const styles = StyleSheet.create({
  opcao: { minHeight: 44, paddingHorizontal: 12, paddingVertical: 8, justifyContent: 'center', borderRadius: 12, borderWidth: 1 },
  opcaoConteudo: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  aviso: { fontSize: 13, lineHeight: 19 },
  avisoSeguranca: { padding: 12, borderWidth: 1, borderRadius: 13, gap: 11 },
  linhaSeguranca: { flexDirection: 'row', alignItems: 'flex-start', gap: 9 },
  textoInfoSeguranca: { flex: 1, fontSize: 13, lineHeight: 19 },
  linkSeguranca: { minHeight: 52, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  linkTexto: { flex: 1, fontSize: 14, fontWeight: '600' },
  excluir: { minHeight: 48, paddingHorizontal: 16, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  excluirTexto: { color: '#fff', fontSize: 15, fontWeight: '700' },
  sair: { minHeight: 48, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  sairTexto: { flex: 1, fontSize: 14, fontWeight: '600' },
});
