import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { ActivityIndicator, Alert, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { ArrowRight, Camera, ChevronDown, ChevronUp, Images, LockKeyhole, Scale, ShieldCheck, Trash2, UserRound } from 'lucide-react-native';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import type { ImagePickerAsset } from 'expo-image-picker';
import { AuthButton, AuthField, AuthMessage } from '../../components/auth/AuthScreen';
import { CartaoMobile, PainelMobile, TextoPainel } from '../../components/dashboard/PainelMobile';
import { useCurrentUser } from '../../hooks/useCurrentUser';
import { calcularImc, objetivos } from '../../features/onboarding/model';
import type { Metricas } from '../../features/onboarding/model';
import type { Objetivo } from '../../types/auth';
import { atualizarMetricasPerfil, buscarPesoAlvo, salvarPesoAlvo } from '../../services/profile';
import { buscarFotoPerfil, fotoPerfilQueryKey, removerFotoPerfil, salvarFotoPerfil } from '../../services/profile-photo';
import { ApiError } from '../../services/api';
import { currentUserQueryKey } from '../../services/auth';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTheme } from '../../contexts/ThemeContext';
import { spacing } from '../../theme/tokens';
import { base64EmBytes, MAX_FOTO_BYTES } from '../../features/evolucao/photos';

const opcoesObjetivo: Objetivo[] = ['EMAGRECER', 'MANTER', 'HIPERTROFIA'];

function decimal(texto: string): number {
  return Number(texto.trim().replace(',', '.'));
}

function campoNumericoAlterado(texto: string, salvo: number | null | undefined): boolean {
  if (salvo == null) return texto.trim().length > 0;
  if (!texto.trim()) return true;
  const atual = decimal(texto);
  return !Number.isFinite(atual) || atual !== salvo;
}

function iniciais(nome: string | null, email: string): string {
  const partes = (nome?.trim() || email).split(/[\s@._-]+/).filter(Boolean);
  return `${partes[0]?.[0] ?? 'U'}${partes[1]?.[0] ?? ''}`.toUpperCase();
}

function InfoConta({ rotulo, valor }: { rotulo: string; valor: string }) {
  const { palette } = useTheme();
  return <View style={styles.infoConta}>
    <Text style={[styles.rotulo, { color: palette.textSecondary }]}>{rotulo}</Text>
    <Text selectable style={[styles.valorInfo, { color: palette.textPrimary }]}>{valor}</Text>
  </View>;
}

export default function Perfil() {
  const { palette } = useTheme();
  const usuario = useCurrentUser();
  const usuarioId = usuario.data?.id;
  const cache = useQueryClient();
  const fotoPerfil = useQuery({ queryKey: fotoPerfilQueryKey(usuarioId ?? 0), queryFn: buscarFotoPerfil, enabled: usuarioId != null });
  const metricasAtuais = usuario.data?.metricas;
  const [peso, setPeso] = useState('');
  const [altura, setAltura] = useState('');
  const [idade, setIdade] = useState('');
  const [sexo, setSexo] = useState<Metricas['sexo']>('M');
  const [objetivo, setObjetivo] = useState<Objetivo>('MANTER');
  const [pesoAlvo, setPesoAlvo] = useState('');
  const [pesoAlvoSalvo, setPesoAlvoSalvo] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [sucesso, setSucesso] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [carregandoPreferencias, setCarregandoPreferencias] = useState(true);
  const [objetivosAberto, setObjetivosAberto] = useState(false);
  const [fotoPreparada, setFotoPreparada] = useState<{ uri: string } | null>(null);
  const [preparandoFoto, setPreparandoFoto] = useState(false);
  const [erroFoto, setErroFoto] = useState<string | null>(null);
  const [sucessoFoto, setSucessoFoto] = useState(false);
  const salvarFoto = useMutation({ mutationFn: salvarFotoPerfil, onSuccess: async () => {
    setFotoPreparada(null);
    setErroFoto(null);
    setSucessoFoto(true);
    if (usuarioId != null) await cache.invalidateQueries({ queryKey: fotoPerfilQueryKey(usuarioId), exact: true });
  }, onError: (error) => setErroFoto(error instanceof ApiError ? error.message : 'Não foi possível salvar a foto. Verifique a conexão e tente novamente.') });
  const apagarFoto = useMutation({ mutationFn: removerFotoPerfil, onSuccess: async () => {
    setErroFoto(null);
    setSucessoFoto(false);
    if (usuarioId != null) await cache.invalidateQueries({ queryKey: fotoPerfilQueryKey(usuarioId), exact: true });
  }, onError: (error) => setErroFoto(error instanceof ApiError ? error.message : 'Não foi possível remover a foto. Tente novamente.') });

  useEffect(() => {
    if (!metricasAtuais) return;
    // Inicializa o formulário quando as métricas da conta chegam ou são atualizadas pela API.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPeso(metricasAtuais.peso == null ? '' : String(metricasAtuais.peso));
    setAltura(metricasAtuais.altura == null ? '' : String(metricasAtuais.altura));
    setIdade(metricasAtuais.idade == null ? '' : String(metricasAtuais.idade));
    setSexo(metricasAtuais.sexo ?? 'M');
    setObjetivo(metricasAtuais.objetivo ?? 'MANTER');
  }, [metricasAtuais]);

  useEffect(() => {
    let ativo = true;
    if (usuarioId == null) return () => { ativo = false; };
    void buscarPesoAlvo(usuarioId).then((alvo) => {
      if (ativo) {
        const valorSalvo = alvo == null ? '' : String(alvo);
        setPesoAlvo(valorSalvo);
        setPesoAlvoSalvo(valorSalvo);
      }
    }).catch(() => {
      if (ativo) setErro('Não foi possível carregar sua meta de peso. Você pode informar uma nova.');
    }).finally(() => {
      if (ativo) setCarregandoPreferencias(false);
    });
    return () => { ativo = false; };
  }, [usuarioId]);

  const pesoNumero = decimal(peso);
  const alturaNumero = decimal(altura);
  const idadeNumero = Number(idade);
  const pesoAlvoNumero = pesoAlvo.trim() ? decimal(pesoAlvo) : null;
  const alteracoesPendentes = metricasAtuais
    ? campoNumericoAlterado(peso, metricasAtuais.peso) ||
      campoNumericoAlterado(altura, metricasAtuais.altura) ||
      campoNumericoAlterado(idade, metricasAtuais.idade) ||
      sexo !== (metricasAtuais.sexo ?? 'M') || objetivo !== (metricasAtuais.objetivo ?? 'MANTER') ||
      (!carregandoPreferencias && pesoAlvo.trim() !== pesoAlvoSalvo.trim())
    : Boolean(peso.trim() || altura.trim() || idade.trim() || sexo !== 'M' || objetivo !== 'MANTER' || (!carregandoPreferencias && pesoAlvo.trim() !== pesoAlvoSalvo.trim()));
  const imc = Number.isFinite(pesoNumero) && Number.isFinite(alturaNumero) && pesoNumero > 0 && alturaNumero > 0
    ? calcularImc(pesoNumero, alturaNumero) : null;
  const faixaImc = imc == null ? 'Informe peso e altura' : imc < 18.5 ? 'Abaixo do peso' : imc < 25 ? 'Peso normal' : imc < 30 ? 'Sobrepeso' : 'Faixa de obesidade';

  async function salvarPerfil() {
    setErro(null);
    setSucesso(false);
    if (!usuario.data) return;
    if (!Number.isFinite(pesoNumero) || pesoNumero < 20 || pesoNumero > 300) return setErro('Informe o peso atual entre 20 e 300 kg.');
    if (!Number.isFinite(alturaNumero) || alturaNumero < 50 || alturaNumero > 250) return setErro('Informe a altura entre 50 e 250 cm.');
    if (!Number.isInteger(idadeNumero) || idadeNumero < 1 || idadeNumero > 120) return setErro('Informe uma idade entre 1 e 120 anos.');
    if (pesoAlvoNumero !== null && (!Number.isFinite(pesoAlvoNumero) || pesoAlvoNumero < 20 || pesoAlvoNumero > 300)) return setErro('A meta de peso deve ficar entre 20 e 300 kg.');

    const metricas: Metricas = { peso: pesoNumero, altura: alturaNumero, idade: idadeNumero, sexo, objetivo };
    setSalvando(true);
    try {
      await salvarPesoAlvo(usuario.data.id, pesoAlvoNumero);
      const perfilAtualizado = await atualizarMetricasPerfil(metricas);
      cache.setQueryData(currentUserQueryKey, perfilAtualizado);
      setPesoAlvoSalvo(pesoAlvo.trim());
      setSucesso(true);
    } catch {
      setErro('Não foi possível salvar seus dados. Confira a conexão e tente novamente.');
    } finally {
      setSalvando(false);
    }
  }

  async function selecionarFoto(origem: 'camera' | 'galeria') {
    setErroFoto(null);
    setSucessoFoto(false);
    setPreparandoFoto(true);
    try {
      let resultado: ImagePicker.ImagePickerResult;
      if (origem === 'camera') {
        const permissao = await ImagePicker.requestCameraPermissionsAsync();
        if (!permissao.granted) {
          setErroFoto('Permita o acesso à câmera nas configurações do aparelho para tirar uma foto.');
          return;
        }
        resultado = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.85 });
      } else {
        resultado = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.85 });
      }
      const asset: ImagePickerAsset | undefined = resultado.assets?.[0];
      if (resultado.canceled || !asset) return;

      const editor = ImageManipulator.manipulate(asset.uri, { maxWidth: 640, maxHeight: 640 });
      const imagem = await editor.renderAsync();
      const comprimida = await imagem.saveAsync({ format: SaveFormat.JPEG, compress: 0.72, base64: true });
      if (!comprimida.base64) throw new Error('Não foi possível preparar a imagem.');
      if (base64EmBytes(comprimida.base64) > MAX_FOTO_BYTES) {
        throw new Error('A foto precisa ter no máximo 1,5 MB após a compressão. Escolha outra imagem.');
      }
      setFotoPreparada({ uri: comprimida.uri });
    } catch (error) {
      setErroFoto(error instanceof Error && error.message.includes('1,5 MB') ? error.message : 'Não foi possível abrir ou preparar essa imagem. Tente outra foto.');
    } finally {
      setPreparandoFoto(false);
    }
  }

  function confirmarRemocaoFoto() {
    if (fotoPreparada) {
      setFotoPreparada(null);
      setErroFoto(null);
      return;
    }
    Alert.alert('Remover foto de perfil?', 'A foto será removida da sua conta.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Remover', style: 'destructive', onPress: () => apagarFoto.mutate() },
    ]);
  }

  if (usuario.isLoading) return <PainelMobile><CartaoMobile titulo="Seu perfil"><ActivityIndicator color={palette.primary} /></CartaoMobile></PainelMobile>;
  if (usuario.isError || !usuario.data) return <PainelMobile><CartaoMobile titulo="Seu perfil">
    <AuthMessage alert>Não foi possível carregar seus dados de perfil.</AuthMessage>
    <AuthButton label="Tentar novamente" onPress={() => void usuario.refetch()} disabled={usuario.isFetching} />
  </CartaoMobile></PainelMobile>;

  return <PainelMobile footer={<View style={styles.footerPerfil}><AuthButton label={salvando ? 'Salvando perfil…' : 'Salvar perfil'} onPress={() => void salvarPerfil()} busy={salvando} /></View>}>
    <View style={styles.intro}>
      <Text style={[styles.eyebrow, { color: palette.primary }]}>PERFIL</Text>
      <Text accessibilityRole="header" style={[styles.titulo, { color: palette.textPrimary }]}>Conta e dados pessoais</Text>
      <TextoPainel>Gerencie seus dados sem duplicar os registros da evolução corporal.</TextoPainel>
    </View>

    <CartaoMobile titulo="Dados da conta">
      <View style={styles.fotoPerfilArea}>
        <View style={[styles.avatar, { backgroundColor: palette.surfaceMuted, borderColor: palette.border }]}>
          {fotoPreparada || fotoPerfil.data ? <Image accessibilityLabel="Foto de perfil" source={{ uri: fotoPreparada?.uri ?? fotoPerfil.data ?? undefined }} style={styles.avatarImagem} />
            : <Text style={[styles.avatarIniciais, { color: palette.primary }]}>{iniciais(usuario.data.nome, usuario.data.email)}</Text>}
        </View>
        <View style={styles.fotoPerfilInfo}>
          <Text style={[styles.valorInfo, { color: palette.textPrimary }]}>Foto de perfil</Text>
          <Text style={[styles.rotulo, { color: palette.textSecondary }]}>Imagem quadrada, salva somente na sua conta.</Text>
        </View>
      </View>
      <View style={styles.acoesFotoPerfil}>
        <Pressable accessibilityRole="button" disabled={preparandoFoto || salvarFoto.isPending || apagarFoto.isPending} onPress={() => { void selecionarFoto('camera'); }} style={[styles.acaoFotoPerfil, { borderColor: palette.border, backgroundColor: palette.surface }]}>
          <Camera size={17} color={palette.primary} /><Text style={[styles.acaoFotoTexto, { color: palette.textPrimary }]}>Câmera</Text>
        </Pressable>
        <Pressable accessibilityRole="button" disabled={preparandoFoto || salvarFoto.isPending || apagarFoto.isPending} onPress={() => { void selecionarFoto('galeria'); }} style={[styles.acaoFotoPerfil, { borderColor: palette.border, backgroundColor: palette.surface }]}>
          <Images size={17} color={palette.primary} /><Text style={[styles.acaoFotoTexto, { color: palette.textPrimary }]}>Galeria</Text>
        </Pressable>
      </View>
      {preparandoFoto || fotoPerfil.isLoading ? <ActivityIndicator color={palette.primary} /> : null}
      {fotoPerfil.isError ? <AuthMessage alert>Não foi possível carregar a foto. Você ainda pode escolher outra imagem e salvar.</AuthMessage> : null}
      {erroFoto ? <AuthMessage alert>{erroFoto}</AuthMessage> : null}
      {sucessoFoto ? <AuthMessage>Foto de perfil atualizada.</AuthMessage> : null}
      {fotoPreparada ? <AuthButton label="Salvar foto de perfil" onPress={() => salvarFoto.mutate(fotoPreparada.uri)} busy={salvarFoto.isPending} disabled={salvarFoto.isPending || apagarFoto.isPending} /> : null}
      {fotoPreparada || fotoPerfil.data ? <Pressable accessibilityRole="button" disabled={salvarFoto.isPending || apagarFoto.isPending} onPress={confirmarRemocaoFoto} style={styles.removerFotoPerfil}>
        <Trash2 size={16} color={palette.textSecondary} /><Text style={[styles.acaoFotoTexto, { color: palette.textSecondary }]}>{fotoPreparada ? 'Descartar seleção' : 'Remover foto'}</Text>
      </Pressable> : <View style={styles.semFoto}><UserRound size={16} color={palette.textSecondary} /><Text style={[styles.rotulo, { color: palette.textSecondary }]}>Nenhuma foto adicionada.</Text></View>}
      <InfoConta rotulo="Nome" valor={usuario.data.nome?.trim() || 'Nome não informado'} />
      <InfoConta rotulo="E-mail" valor={usuario.data.email} />
      <TextoPainel>Para manter a segurança, a alteração do e-mail é feita pelo suporte da conta.</TextoPainel>
    </CartaoMobile>

    <CartaoMobile titulo="Dados corporais" action={{ label: 'Abrir Evolução', onPress: () => router.navigate('/evolucao') }}>
      <View style={styles.resumoDuplo}>
        <View style={[styles.resumoBox, { borderColor: palette.border, backgroundColor: palette.surface }]}>
          <Text style={[styles.rotulo, { color: palette.textSecondary }]}>Peso atual</Text>
          <Text style={[styles.valorDestaque, { color: palette.textPrimary }]}>{Number.isFinite(pesoNumero) && pesoNumero > 0 ? `${pesoNumero} kg` : '—'}</Text>
          <Pressable accessibilityRole="button" onPress={() => router.navigate('/evolucao')} style={styles.linkLinha}>
            <Text style={[styles.linkTexto, { color: palette.primary }]}>Registrar peso</Text><ArrowRight size={15} color={palette.primary} />
          </Pressable>
        </View>
        <View style={[styles.resumoBox, { borderColor: palette.border, backgroundColor: palette.surface }]}>
          <Text style={[styles.rotulo, { color: palette.textSecondary }]}>IMC</Text>
          <Text style={[styles.valorDestaque, { color: palette.textPrimary }]}>{imc == null ? '—' : imc.toFixed(1)}</Text>
          <Text style={[styles.faixaImc, { color: palette.primary }]}>{faixaImc}</Text>
        </View>
      </View>
      <View style={styles.camposDuplos}>
        <View style={styles.campoMetade}><AuthField label="Peso atual (kg)" value={peso} onChangeText={(valor) => { setPeso(valor); setSucesso(false); setErro(null); }} keyboardType="decimal-pad" inputMode="decimal" /></View>
        <View style={styles.campoMetade}><AuthField label="Altura (cm)" value={altura} onChangeText={(valor) => { setAltura(valor); setSucesso(false); setErro(null); }} keyboardType="decimal-pad" inputMode="decimal" /></View>
      </View>
      <View style={styles.camposDuplos}>
        <View style={styles.campoMetade}><AuthField label="Idade" value={idade} onChangeText={(valor) => { setIdade(valor); setSucesso(false); setErro(null); }} keyboardType="number-pad" inputMode="numeric" /></View>
        <View style={styles.campoMetade}>
          <Text style={[styles.rotuloCampo, { color: palette.textPrimary }]}>Sexo para cálculo</Text>
          <View style={styles.linhaOpcoes}>{(['F', 'M'] as const).map((valor) => {
            const ativo = sexo === valor;
            return <Pressable key={valor} accessibilityRole="radio" accessibilityState={{ checked: ativo }} onPress={() => { setSexo(valor); setSucesso(false); setErro(null); }} style={[styles.opcao, { backgroundColor: ativo ? palette.primary : palette.surfaceMuted, borderColor: ativo ? palette.primary : palette.border }]}>
              <Text style={{ color: ativo ? palette.primaryContent : palette.textPrimary, fontWeight: '700' }}>{valor === 'F' ? 'Feminino' : 'Masculino'}</Text>
            </Pressable>;
          })}</View>
        </View>
      </View>
      <View style={[styles.avisoImc, { backgroundColor: palette.surfaceMuted, borderColor: palette.border }]}>
        <Scale size={18} color={palette.textSecondary} />
        <TextoPainel>O IMC é apenas uma referência matemática. Ele não distingue massa magra e gordura e não deve ser usado isoladamente como diagnóstico.</TextoPainel>
      </View>
    </CartaoMobile>

    <View style={[styles.cardObjetivos, { backgroundColor: palette.surface, borderColor: palette.border }]}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: objetivosAberto }} onPress={() => setObjetivosAberto((aberto) => !aberto)} style={styles.cabecalhoObjetivos}>
        <View style={styles.textoCabecalhoObjetivos}>
          <Text accessibilityRole="header" style={[styles.tituloObjetivos, { color: palette.textPrimary }]}>Objetivos</Text>
          <Text style={[styles.rotulo, { color: palette.textSecondary }]}>{objetivosAberto ? 'Toque para recolher' : `Objetivo principal: ${objetivos[objetivo]}`}</Text>
        </View>
        {objetivosAberto ? <ChevronUp size={20} color={palette.textSecondary} /> : <ChevronDown size={20} color={palette.textSecondary} />}
      </Pressable>
      {objetivosAberto ? <View style={styles.conteudoObjetivos}>
      <Text style={[styles.rotuloCampo, { color: palette.textPrimary }]}>Objetivo principal</Text>
      <View style={styles.listaObjetivos}>{opcoesObjetivo.map((item) => {
        const ativo = objetivo === item;
        return <Pressable key={item} accessibilityRole="radio" accessibilityState={{ checked: ativo }} onPress={() => { setObjetivo(item); setSucesso(false); setErro(null); }} style={[styles.opcaoObjetivo, { backgroundColor: ativo ? `${palette.primary}18` : palette.surface, borderColor: ativo ? palette.primary : palette.border }]}>
          <Text style={{ color: ativo ? palette.primary : palette.textPrimary, fontWeight: '600' }}>{objetivos[item]}</Text>
        </Pressable>;
      })}</View>
      <AuthField label="Peso-meta (kg, opcional)" value={pesoAlvo} onChangeText={(valor) => { setPesoAlvo(valor); setSucesso(false); setErro(null); }} keyboardType="decimal-pad" inputMode="decimal" placeholder="Ex.: 75" />
      {carregandoPreferencias ? <ActivityIndicator color={palette.primary} /> : null}
      <Pressable accessibilityRole="button" onPress={() => router.navigate('/dieta')} style={styles.linkLinha}>
        <Text style={[styles.linkTexto, { color: palette.primary }]}>Revisar metas nutricionais</Text><ArrowRight size={15} color={palette.primary} />
      </Pressable>
      </View> : null}
    </View>

    <CartaoMobile titulo="Privacidade">
      <View style={styles.privacidadeLinha}><ShieldCheck size={21} color={palette.primary} /><TextoPainel>Fotos de progresso e dados pessoais são acessíveis somente pela conta autenticada.</TextoPainel></View>
      <View style={styles.privacidadeLinha}><LockKeyhole size={21} color={palette.primary} /><TextoPainel>Senha, exportação e exclusão da conta ficam nas configurações de segurança.</TextoPainel></View>
      <AuthButton label="Abrir configurações de segurança" secondary onPress={() => router.navigate('/configuracoes')} />
    </CartaoMobile>

    {alteracoesPendentes ? <AuthMessage alert>Há alterações ainda não salvas. Revise os campos e toque em “Salvar perfil”.</AuthMessage> : null}
    {erro ? <AuthMessage alert>{erro}</AuthMessage> : null}
    {sucesso ? <AuthMessage>Perfil atualizado com sucesso.</AuthMessage> : null}
  </PainelMobile>;
}

const styles = StyleSheet.create({
  footerPerfil: { width: '100%', maxWidth: 640, alignSelf: 'center' },
  intro: { gap: spacing.xs, paddingVertical: spacing.xs },
  eyebrow: { fontSize: 12, fontWeight: '800', letterSpacing: 1.2 },
  titulo: { fontSize: 25, lineHeight: 32, fontWeight: '800' },
  fotoPerfilArea: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  avatar: { width: 76, height: 76, borderRadius: 38, borderWidth: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  avatarImagem: { width: '100%', height: '100%' }, avatarIniciais: { fontSize: 22, fontWeight: '800' }, fotoPerfilInfo: { flex: 1, gap: 4 },
  acoesFotoPerfil: { flexDirection: 'row', gap: spacing.sm }, acaoFotoPerfil: { minHeight: 44, flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, borderWidth: 1, borderRadius: 12 },
  acaoFotoTexto: { fontSize: 13, fontWeight: '600' }, removerFotoPerfil: { minHeight: 40, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.xs },
  semFoto: { minHeight: 34, flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  infoConta: { minHeight: 70, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, justifyContent: 'center', gap: 5, borderRadius: 14, backgroundColor: 'rgba(128, 150, 128, 0.10)' },
  rotulo: { fontSize: 13 }, valorInfo: { fontSize: 15, fontWeight: '600' },
  resumoDuplo: { flexDirection: 'row', gap: spacing.sm },
  resumoBox: { flex: 1, minHeight: 116, borderWidth: 1, borderRadius: 15, padding: spacing.md, justifyContent: 'space-between', gap: spacing.xs },
  valorDestaque: { fontSize: 22, fontWeight: '800' }, faixaImc: { fontSize: 12, fontWeight: '700' },
  linkLinha: { minHeight: 36, flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start' }, linkTexto: { fontSize: 14, fontWeight: '700' },
  camposDuplos: { flexDirection: 'row', gap: spacing.sm }, campoMetade: { flex: 1, minWidth: 0, gap: spacing.xs },
  rotuloCampo: { fontSize: 13, fontWeight: '600' }, linhaOpcoes: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  opcao: { minHeight: 44, flex: 1, paddingHorizontal: spacing.sm, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  avisoImc: { borderWidth: 1, borderRadius: 13, padding: spacing.md, flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  cardObjetivos: { borderWidth: 1, borderRadius: 18, padding: spacing.lg, gap: spacing.md, elevation: 1 }, cabecalhoObjetivos: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  textoCabecalhoObjetivos: { flex: 1, gap: 4 }, tituloObjetivos: { fontSize: 20, fontWeight: '700' }, conteudoObjetivos: { gap: spacing.md },
  listaObjetivos: { gap: spacing.xs }, opcaoObjetivo: { minHeight: 46, paddingLeft: spacing.md, paddingRight: 36, borderRadius: 12, borderWidth: 1, justifyContent: 'center' },
  privacidadeLinha: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
});
