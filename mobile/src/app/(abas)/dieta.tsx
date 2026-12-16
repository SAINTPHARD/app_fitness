import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle as SvgCircle } from 'react-native-svg';
import { ArrowRightLeft, Beef, Camera, CheckCircle2, ChevronDown, ChevronUp, Clock3, Copy, Droplet, Flame, Images, Pencil, Plus, Trash2, Utensils, Wheat, X } from 'lucide-react-native';
import * as ImagePicker from 'expo-image-picker';
import type { ImagePickerAsset } from 'expo-image-picker';
import { AuthButton, AuthField, AuthMessage } from '../../components/auth/AuthScreen';
import { CartaoMobile, PainelMobile, TextoPainel } from '../../components/dashboard/PainelMobile';
import { CalendarioSemanal, formatarDataDieta } from '../../components/dieta/CalendarioSemanal';
import { DistribuicaoMacronutrientes } from '../../components/dieta/DistribuicaoMacronutrientes';
import { AnalisesHistoricoDieta } from '../../components/dieta/AnalisesHistoricoDieta';
import { useTheme } from '../../contexts/ThemeContext';
import { chavesMetas, metasCampos } from '../../features/onboarding/model';
import type { Metas } from '../../features/onboarding/model';
import { formatarHorario, HORARIOS_REFEICAO_PADRAO, horarioValido } from '../../features/dieta/meal-time';
import { adicionarAgua, adicionarAlimento, buscarAgua, buscarRefeicoes, buscarSugestoesAlimento, concluirRefeicao, criarRefeicao, dataLocalISO, dietaQueryKey, editarAlimento, editarRefeicao, removerAlimento, removerRefeicao, type AlimentoDia, type AlimentoEdicao, type RefeicaoDia, type SugestaoAlimento } from '../../services/fitness';
import { atualizarMetas, buscarMetas, metasQueryKey } from '../../services/profile';
import { buscarAlimentosOpenFoodFacts, type AlimentoOpenFoodFacts } from '../../services/openFoodFacts';
import { analisarFotoPrato, type AlimentoAnalisadoPrato } from '../../services/meal-photo-analysis';
import { ApiError } from '../../services/api';
import { useCurrentUser } from '../../hooks/useCurrentUser';
import { semanticColors } from '../../theme/palettes';
import { spacing } from '../../theme/tokens';

const chaveRefeicoes = (data: string) => [...dietaQueryKey(data), 'refeicoes'] as const;
const chaveAgua = (data: string) => [...dietaQueryKey(data), 'agua'] as const;
const CHAVE_MODELO_DIETA = 'system-fitness:dieta-padrao:';
const resumoMacros = [
  { campo: 'proteinas', titulo: 'Proteínas', cor: semanticColors.protein },
  { campo: 'carboidratos', titulo: 'Carboidratos', cor: semanticColors.carbohydrate },
  { campo: 'gorduras', titulo: 'Gorduras', cor: semanticColors.fat },
] as const;

type RefeicaoModelo = { nome: string; horario: string | null; alimentos: AlimentoEdicao[] };
type PainelDieta = 'gerenciar' | 'repetir' | 'editar-alimento' | 'transferir-alimento' | 'editar-refeicao' | null;
type RascunhoFoto = { chave: string; nome: string; quantidade: string; calorias: string; proteinas: string; carboidratos: string; gorduras: string };
type CampoRascunhoFoto = keyof Omit<RascunhoFoto, 'chave'>;

function proximaDataISO(data: string): string {
  const [ano = 1970, mes = 1, dia = 1] = data.split('-').map(Number);
  const dataProxima = new Date(ano, mes - 1, dia, 12);
  dataProxima.setDate(dataProxima.getDate() + 1);
  return dataLocalISO(dataProxima);
}

function criarModelo(refeicoes: readonly RefeicaoDia[]): RefeicaoModelo[] {
  return refeicoes.map((refeicao) => ({
    nome: refeicao.nome,
    horario: refeicao.horario,
    alimentos: refeicao.alimentos.map(({ nome, quantidade, calorias, proteinas, carboidratos, gorduras }) => ({
      nome, quantidade, calorias, proteinas, carboidratos, gorduras,
    })),
  }));
}

function numeroDigitado(valor: string): number | null {
  const numero = Number(valor.trim().replace(',', '.'));
  return Number.isFinite(numero) && numero >= 0 ? numero : null;
}

function lerPorcaoGramas(valor: string): number | null {
  const porcao = Number(valor.trim().replace(',', '.'));
  return Number.isFinite(porcao) && porcao >= 1 && porcao <= 2000 ? porcao : null;
}

function mensagemErroAnaliseFoto(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Não foi possível analisar a foto. Tente novamente.';
  if (error.status === 401) return 'Sua sessão expirou. Entre novamente para analisar a refeição.';
  if (error.status === 413) return 'A imagem ficou acima do limite de 10 MB. Escolha outra foto.';
  if (error.status === 422) return 'Não consegui identificar os alimentos. Deixe o prato inteiro visível, aproxime a câmera e tente com boa iluminação.';
  if (error.status === 502) return 'A IA não conseguiu analisar esta imagem. Tente outra foto do prato.';
  if (error.code === 'REQUEST_TIMEOUT') return 'A análise demorou mais que o esperado. Verifique a conexão e tente novamente.';
  if (error.status === null) return 'Sem conexão com o servidor. Confira a internet e tente novamente.';
  if (error.status === 400) return 'O arquivo escolhido não é uma imagem válida. Selecione outra foto.';
  return 'Ocorreu um erro ao analisar a foto. Tente novamente.';
}

function criarRascunhosFoto(alimentos: readonly AlimentoAnalisadoPrato[]): RascunhoFoto[] {
  const base = Date.now();
  return alimentos.map((alimento, index) => ({
    chave: `${base}-${index}`,
    nome: alimento.nome,
    quantidade: alimento.quantidade,
    calorias: String(Math.round(alimento.calorias)),
    proteinas: String(alimento.proteinas),
    carboidratos: String(alimento.carboidratos),
    gorduras: String(alimento.gorduras),
  }));
}

function arredondarNutriente(valor: number): number {
  return Math.round(valor * 10) / 10;
}

function formatarNumero(valor: number): string {
  return valor.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
}

function AnelMeta({ consumido, meta, restante }: { consumido: number; meta: number | null; restante: number }) {
  const { palette } = useTheme();
  const centro = 55;
  const raio = 42;
  const circunferencia = 2 * Math.PI * raio;
  const progresso = meta && meta > 0 ? Math.min(consumido / meta, 1) : 0;
  return <View accessible accessibilityRole="image" accessibilityLabel={`${restante} calorias restantes de ${meta ?? 'meta não definida'}`} style={styles.anelMeta}>
    <Svg width={110} height={110} viewBox="0 0 110 110">
      <SvgCircle cx={centro} cy={centro} r={raio} fill="none" stroke={palette.surfaceMuted} strokeWidth={10} />
      <SvgCircle cx={centro} cy={centro} r={raio} fill="none" stroke={palette.primary} strokeWidth={10}
        strokeDasharray={`${circunferencia} ${circunferencia}`} strokeDashoffset={circunferencia * (1 - progresso)} strokeLinecap="round"
        transform={`rotate(-90 ${centro} ${centro})`} />
    </Svg>
    <View pointerEvents="none" style={styles.centroAnel}>
      <Text style={[styles.valorAnel, { color: palette.textPrimary }]}>{restante.toLocaleString('pt-BR')}</Text>
      <Text style={[styles.labelAnel, { color: palette.textSecondary }]}>Restantes</Text>
    </View>
  </View>;
}

function ResumoNutricional({ totais, metas }: {
  totais: { proteinas: number; carboidratos: number; gorduras: number };
  metas: Partial<Record<'proteinas' | 'carboidratos' | 'gorduras', number | null>> | undefined;
}) {
  const { palette } = useTheme();
  return <View style={[styles.cartaoResumo, { backgroundColor: palette.surface, borderColor: palette.border }]}>
    <Text accessibilityRole="header" style={[styles.tituloResumo, { color: palette.textPrimary }]}>Resumo Nutricional</Text>
    <View style={styles.linhaResumoMacros}>{resumoMacros.map(({ campo, titulo, cor }) => {
      const meta = metas?.[campo] ?? null;
      const percentual = meta && meta > 0 ? Math.min(totais[campo] / meta, 1) : 0;
      return <View key={campo} style={styles.itemResumoMacro} accessibilityLabel={`${titulo}: ${formatarNumero(totais[campo])} gramas de ${meta ?? 'meta não definida'}`}>
        <Text numberOfLines={1} style={[styles.rotuloResumoMacro, { color: palette.textSecondary }]}>{titulo}</Text>
        <View style={[styles.trilhoResumo, { backgroundColor: palette.surfaceMuted }]}><View style={[styles.progressoResumo, { width: `${percentual * 100}%`, backgroundColor: cor }]} /></View>
      </View>;
    })}</View>
  </View>;
}

function CartaoMacro({ titulo, consumido, meta, cor, fundo, icone, unidade }: {
  titulo: string; consumido: number; meta: number | null; cor: string; fundo: string; unidade: string; icone: React.ReactNode;
}) {
  const { palette } = useTheme();
  const percentual = meta && meta > 0 ? Math.min(Math.round(consumido / meta * 100), 100) : 0;
  return <View style={[styles.cartaoMacro, { backgroundColor: palette.surface, borderColor: palette.border }]}>
    <View style={styles.cabecalhoMacro}><View style={[styles.iconeMacro, { backgroundColor: fundo }]}>{icone}</View><Text style={[styles.rotulo, { color: palette.textPrimary }]}>{titulo}</Text></View>
    <Text style={[styles.valorMacro, { color: palette.textPrimary }]}>{formatarNumero(consumido)}<Text style={[styles.unidadeMacro, { color: palette.textSecondary }]}> / {meta == null ? '—' : `${formatarNumero(meta)}${unidade}`}</Text></Text>
    <View style={styles.linhaProgressoMacro}><View style={[styles.trilhoMacro, { backgroundColor: palette.surfaceMuted }]}><View style={[styles.progressoMacro, { width: `${percentual}%`, backgroundColor: cor }]} /></View><Text style={[styles.percentualMacro, { color: palette.textSecondary }]}>{percentual}%</Text></View>
  </View>;
}

export default function Dieta() {
  const { palette } = useTheme();
  const client = useQueryClient();
  const usuario = useCurrentUser();
  const [dataSelecionada, setDataSelecionada] = useState(() => dataLocalISO());
  const refeicoesKey = chaveRefeicoes(dataSelecionada);
  const aguaKey = chaveAgua(dataSelecionada);
  const [modalVisivel, setModalVisivel] = useState(false);
  const [modalMetasVisivel, setModalMetasVisivel] = useState(false);
  const [modalAguaVisivel, setModalAguaVisivel] = useState(false);
  const [quantidadeAguaManual, setQuantidadeAguaManual] = useState('');
  const [erroAguaManual, setErroAguaManual] = useState<string | null>(null);
  const [buscaAssistidaAberta, setBuscaAssistidaAberta] = useState(false);
  const [acoesDietaAberta, setAcoesDietaAberta] = useState(false);
  const [metasEdicao, setMetasEdicao] = useState<Record<keyof Metas, string>>({ calorias: '', proteinas: '', carboidratos: '', gorduras: '', aguaMl: '' });
  const [refeicaoAtiva, setRefeicaoAtiva] = useState<Pick<RefeicaoDia, 'id' | 'nome'> | null>(null);
  const [nomeRefeicao, setNomeRefeicao] = useState('');
  const [horario, setHorario] = useState('');
  const [busca, setBusca] = useState('');
  const [porcoesOpenFoodFacts, setPorcoesOpenFoodFacts] = useState<Record<string, string>>({});
  const [mensagemModal, setMensagemModal] = useState<string | null>(null);
  const [fotoPrato, setFotoPrato] = useState<ImagePickerAsset | null>(null);
  const [alimentosFoto, setAlimentosFoto] = useState<RascunhoFoto[]>([]);
  const [refeicaoFotoId, setRefeicaoFotoId] = useState<number | null>(null);
  const [mensagemFoto, setMensagemFoto] = useState<string | null>(null);
  const [erroFoto, setErroFoto] = useState<string | null>(null);
  const [salvandoAlimentosFoto, setSalvandoAlimentosFoto] = useState(false);
  const requisicaoFoto = useRef(0);
  const [painelDieta, setPainelDieta] = useState<PainelDieta>(null);
  const [processandoAcao, setProcessandoAcao] = useState(false);
  const [mensagemAcao, setMensagemAcao] = useState<string | null>(null);
  const [alimentoSelecionado, setAlimentoSelecionado] = useState<{ refeicao: RefeicaoDia; alimento: AlimentoDia } | null>(null);
  const [acaoTransferencia, setAcaoTransferencia] = useState<'copiar' | 'mover'>('copiar');
  const [rascunhoAlimento, setRascunhoAlimento] = useState({ nome: '', quantidade: '', proteinas: '', carboidratos: '', gorduras: '' });
  const [refeicaoSelecionada, setRefeicaoSelecionada] = useState<RefeicaoDia | null>(null);
  const [nomeRefeicaoEdicao, setNomeRefeicaoEdicao] = useState('');
  const [horarioRefeicaoEdicao, setHorarioRefeicaoEdicao] = useState('');
  const [dataDestino, setDataDestino] = useState(() => proximaDataISO(dataLocalISO()));
  const [modeloPadrao, setModeloPadrao] = useState<RefeicaoModelo[] | null>(null);
  const [estadoModeloPadrao, setEstadoModeloPadrao] = useState<{ chave: string; existe: boolean } | null>(null);
  const [fonteRepeticao, setFonteRepeticao] = useState<'dia' | 'padrao'>('dia');
  const chaveModeloPadrao = usuario.data?.id ? `${CHAVE_MODELO_DIETA}${usuario.data.id}` : null;
  const temModeloPadrao = Boolean(chaveModeloPadrao && estadoModeloPadrao?.chave === chaveModeloPadrao && estadoModeloPadrao.existe);
  useEffect(() => {
    let ativo = true;
    if (!chaveModeloPadrao) return () => { ativo = false; };

    void AsyncStorage.getItem(chaveModeloPadrao).then((salvo) => {
      if (ativo) setEstadoModeloPadrao({ chave: chaveModeloPadrao, existe: Boolean(salvo) });
    }).catch(() => {
      if (ativo) setEstadoModeloPadrao({ chave: chaveModeloPadrao, existe: false });
    });
    return () => { ativo = false; };
  }, [chaveModeloPadrao]);
  const metas = useQuery({ queryKey: metasQueryKey, queryFn: buscarMetas });
  const refeicoes = useQuery({ queryKey: refeicoesKey, queryFn: () => buscarRefeicoes(dataSelecionada) });
  const agua = useQuery({ queryKey: aguaKey, queryFn: () => buscarAgua(dataSelecionada) });
  const registrarAgua = useMutation({
    mutationFn: ({ data, ml }: { data: string; ml: number }) => adicionarAgua(data, ml),
    onSuccess: async (_registro, variaveis) => {
      setErroAguaManual(null);
      setModalAguaVisivel(false);
      setQuantidadeAguaManual('');
      await Promise.all([client.invalidateQueries({ queryKey: chaveAgua(variaveis.data) }), client.invalidateQueries({ queryKey: ['fitness', 'relatorio'] })]);
    },
    onError: () => { setErroAguaManual('Não foi possível registrar a água. Confira a conexão e tente novamente.'); },
  });
  const concluir = useMutation({ mutationFn: ({ id }: { id: number; data: string }) => concluirRefeicao(id), onSuccess: async (_resultado, variaveis) => {
    await Promise.all([client.invalidateQueries({ queryKey: chaveRefeicoes(variaveis.data) }), client.invalidateQueries({ queryKey: ['fitness', 'relatorio'] })]);
  } });
  const criar = useMutation({ mutationFn: ({ data, nome, horario }: { data: string; nome: string; horario: string }) => criarRefeicao(data, nome, horario), onSuccess: async (novaRefeicao) => {
    const chave = chaveRefeicoes(novaRefeicao.data);
    client.setQueryData<RefeicaoDia[]>(chave, (atual) => [...(atual ?? []).filter((item) => item.id !== novaRefeicao.id), novaRefeicao]);
    setRefeicaoAtiva({ id: novaRefeicao.id, nome: novaRefeicao.nome });
    setRefeicaoFotoId(novaRefeicao.id);
    setMensagemModal('Refeição criada. Agora você pode buscar e adicionar alimentos.');
    await client.invalidateQueries({ queryKey: chave });
  } });
  const pesquisar = useMutation({ mutationFn: buscarSugestoesAlimento });
  const pesquisarCatalogoOpenFoodFacts = useMutation({ mutationFn: buscarAlimentosOpenFoodFacts });
  const analisarFoto = useMutation({ mutationFn: analisarFotoPrato });
  const salvarMetas = useMutation({ mutationFn: atualizarMetas, onSuccess: (novasMetas) => {
    client.setQueryData(metasQueryKey, novasMetas);
    setModalMetasVisivel(false);
  } });
  const incluirAlimento = useMutation({ mutationFn: (alimento: SugestaoAlimento) => adicionarAlimento(refeicaoAtiva!.id, alimento), onSuccess: async (atualizada) => {
    const chave = chaveRefeicoes(atualizada.data);
    client.setQueryData<RefeicaoDia[]>(chave, (atual) => (atual ?? []).map((item) => item.id === atualizada.id ? atualizada : item));
    setMensagemModal('Alimento adicionado; calorias e macros atualizados pelo servidor.');
    await Promise.all([client.invalidateQueries({ queryKey: chave }), client.invalidateQueries({ queryKey: ['fitness', 'relatorio'] })]);
  } });
  const totais = useMemo(() => (refeicoes.data ?? []).reduce((acc, refeicao) => {
    for (const alimento of refeicao.alimentos) {
      acc.calorias += alimento.calorias; acc.proteinas += alimento.proteinas;
      acc.carboidratos += alimento.carboidratos; acc.gorduras += alimento.gorduras;
    }
    return acc;
  }, { calorias: 0, proteinas: 0, carboidratos: 0, gorduras: 0 }), [refeicoes.data]);
  const aguaMl = (agua.data ?? []).reduce((sum, item) => sum + item.quantidadeMl, 0);
  const falha = refeicoes.isError || agua.isError || metas.isError;
  const tentarNovamente = () => { void Promise.all([refeicoes.refetch(), agua.refetch(), metas.refetch()]); };
  const abrirEdicaoMetas = () => {
    setMetasEdicao({
      calorias: String(metas.data?.calorias ?? ''), proteinas: String(metas.data?.proteinas ?? ''),
      carboidratos: String(metas.data?.carboidratos ?? ''), gorduras: String(metas.data?.gorduras ?? ''), aguaMl: String(metas.data?.aguaMl ?? ''),
    });
    setModalMetasVisivel(true);
  };
  const confirmarMetas = () => {
    const novas = Object.fromEntries(chavesMetas.map((campo) => [campo, Number(metasEdicao[campo].trim())])) as Metas;
    const invalida = chavesMetas.find((campo) => {
      const { min, max } = metasCampos[campo];
      return !Number.isInteger(novas[campo]) || novas[campo] < min || novas[campo] > max;
    });
    if (invalida) {
      Alert.alert('Meta inválida', `Informe ${metasCampos[invalida].rotulo.toLowerCase()} entre ${metasCampos[invalida].min} e ${metasCampos[invalida].max}.`);
      return;
    }
    salvarMetas.mutate(novas);
  };
  const confirmarAguaManual = () => {
    const ml = Number(quantidadeAguaManual.trim());
    if (!Number.isInteger(ml) || ml < 1 || ml > 5000) {
      setErroAguaManual('Informe uma quantidade entre 1 e 5.000 ml.');
      return;
    }
    setErroAguaManual(null);
    registrarAgua.mutate({ data: dataSelecionada, ml });
  };
  const selecionarRefeicaoBusca = (refeicao: RefeicaoDia) => {
    setRefeicaoAtiva({ id: refeicao.id, nome: refeicao.nome });
    setRefeicaoFotoId(refeicao.id);
    setMensagemModal(null);
    setErroFoto(null);
  };
  const limparAnaliseFoto = () => {
    requisicaoFoto.current += 1;
    analisarFoto.reset();
    setFotoPrato(null); setAlimentosFoto([]); setRefeicaoFotoId(null);
    setMensagemFoto(null); setErroFoto(null); setSalvandoAlimentosFoto(false);
  };
  const abrirNovaRefeicao = () => {
    setRefeicaoAtiva(null); setNomeRefeicao(''); setHorario(''); setBusca(''); setPorcoesOpenFoodFacts({}); setMensagemModal(null);
    limparAnaliseFoto();
    pesquisar.reset(); pesquisarCatalogoOpenFoodFacts.reset(); incluirAlimento.reset(); criar.reset(); setModalVisivel(true);
  };
  const abrirAdicionarAlimento = (refeicao: RefeicaoDia) => {
    setRefeicaoAtiva({ id: refeicao.id, nome: refeicao.nome }); setBusca(''); setPorcoesOpenFoodFacts({}); setMensagemModal(null);
    limparAnaliseFoto(); setRefeicaoFotoId(refeicao.id);
    pesquisar.reset(); pesquisarCatalogoOpenFoodFacts.reset(); incluirAlimento.reset(); setModalVisivel(true);
  };
  const escolherFotoPrato = async (origem: 'camera' | 'galeria') => {
    setErroFoto(null); setMensagemFoto(null);
    try {
      let resultado: ImagePicker.ImagePickerResult;
      if (origem === 'camera') {
        const permissao = await ImagePicker.requestCameraPermissionsAsync();
        if (!permissao.granted) {
          setErroFoto('Permita o acesso à câmera nas configurações do aparelho para fotografar o prato.');
          return;
        }
        resultado = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], allowsEditing: false, quality: 0.7 });
      } else {
        if (Platform.OS === 'ios') {
          const permissao = await ImagePicker.requestMediaLibraryPermissionsAsync();
          if (!permissao.granted) {
            setErroFoto('Permita o acesso às fotos nas configurações do aparelho para escolher uma imagem.');
            return;
          }
        }
        resultado = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: false, quality: 0.7 });
      }

      const asset = resultado.assets?.[0];
      if (resultado.canceled || !asset) return;

      setFotoPrato(asset); setAlimentosFoto([]);
      if (!refeicaoFotoId) setRefeicaoFotoId(refeicaoAtiva?.id ?? refeicoes.data?.[0]?.id ?? null);
      const idRequisicao = ++requisicaoFoto.current;
      analisarFoto.mutate(asset, {
        onSuccess: (alimentos) => {
          if (requisicaoFoto.current !== idRequisicao) return;
          setAlimentosFoto(criarRascunhosFoto(alimentos));
          if (alimentos.length === 0) setErroFoto('A análise não retornou alimentos. Deixe o prato inteiro visível, aproxime a câmera e tente com boa iluminação.');
        },
        onError: (error) => {
          if (requisicaoFoto.current === idRequisicao) setErroFoto(mensagemErroAnaliseFoto(error));
        },
      });
    } catch {
      setErroFoto(origem === 'camera'
        ? 'Não foi possível abrir a câmera. Verifique a permissão e tente novamente.'
        : 'Não foi possível abrir a galeria. Tente novamente.');
    }
  };
  const atualizarCampoFoto = (chave: string, campo: CampoRascunhoFoto, valor: string) => {
    setAlimentosFoto((atual) => atual.map((item) => item.chave === chave ? { ...item, [campo]: valor } : item));
  };
  const removerRascunhoFoto = (chave: string) => setAlimentosFoto((atual) => atual.filter((item) => item.chave !== chave));
  const salvarAlimentosFoto = async () => {
    if (!alimentosFoto.length) {
      setErroFoto('A análise não retornou alimentos para salvar.');
      return;
    }
    const destino = refeicoes.data?.find((item) => item.id === refeicaoFotoId)
      ?? (refeicaoAtiva?.id === refeicaoFotoId ? refeicaoAtiva : null);
    if (!destino) {
      setErroFoto('Escolha a refeição em que deseja registrar os alimentos.');
      return;
    }
    const preparados = alimentosFoto.map((item) => ({
      item,
      calorias: item.calorias.trim() ? numeroDigitado(item.calorias) : null,
      proteinas: item.proteinas.trim() ? numeroDigitado(item.proteinas) : null,
      carboidratos: item.carboidratos.trim() ? numeroDigitado(item.carboidratos) : null,
      gorduras: item.gorduras.trim() ? numeroDigitado(item.gorduras) : null,
    }));
    if (preparados.some(({ item, calorias, proteinas, carboidratos, gorduras }) => !item.nome.trim() || !item.quantidade.trim()
      || calorias === null || !Number.isInteger(calorias) || proteinas === null || carboidratos === null || gorduras === null)) {
      setErroFoto('Revise nome, porção, calorias inteiras e os três macronutrientes de cada alimento.');
      return;
    }

    setSalvandoAlimentosFoto(true); setErroFoto(null); setMensagemFoto(null);
    let salvos = 0;
    try {
      for (const alimento of preparados) {
        const atualizada = await adicionarAlimento(destino.id, {
          nome: alimento.item.nome.trim(), porcao: alimento.item.quantidade.trim(),
          calorias: alimento.calorias!, proteinas: alimento.proteinas!,
          carboidratos: alimento.carboidratos!, gorduras: alimento.gorduras!,
        });
        salvos += 1;
        client.setQueryData<RefeicaoDia[]>(chaveRefeicoes(atualizada.data), (atual) =>
          (atual ?? []).map((refeicao) => refeicao.id === atualizada.id ? atualizada : refeicao));
      }
      await invalidarRefeicoes(dataSelecionada);
      setAlimentosFoto([]); setFotoPrato(null);
      setMensagemFoto(`${salvos} alimento(s) adicionado(s) a ${destino.nome}.`);
    } catch (error) {
      if (salvos > 0) await invalidarRefeicoes(dataSelecionada);
      setErroFoto(salvos > 0
        ? `${salvos} alimento(s) foram salvos; os demais não foram. ${mensagemErroAnaliseFoto(error)}`
        : mensagemErroAnaliseFoto(error));
    } finally {
      setSalvandoAlimentosFoto(false);
    }
  };
  const pesquisarEmTodasAsFontes = () => {
    if (busca.trim().length < 2) { setMensagemModal('Digite pelo menos duas letras para buscar alimentos.'); return; }
    const termo = busca.trim();
    setMensagemModal(null);
    setPorcoesOpenFoodFacts({});
    pesquisar.reset();
    pesquisarCatalogoOpenFoodFacts.reset();
    pesquisar.mutate(termo);
    pesquisarCatalogoOpenFoodFacts.mutate(termo);
  };
  const adicionarAlimentoOpenFoodFacts = (alimento: AlimentoOpenFoodFacts) => {
    const porcaoGramas = lerPorcaoGramas(porcoesOpenFoodFacts[alimento.id] ?? '100');
    if (porcaoGramas === null) {
      setMensagemModal('Informe uma porção válida entre 1 e 2.000 gramas.');
      return;
    }
    const fator = porcaoGramas / 100;
    incluirAlimento.mutate({
      nome: alimento.nome,
      porcao: `${formatarNumero(porcaoGramas)}g`,
      calorias: Math.round(alimento.caloriasPor100g * fator),
      proteinas: arredondarNutriente(alimento.proteinasPor100g * fator),
      carboidratos: arredondarNutriente(alimento.carboidratosPor100g * fator),
      gorduras: arredondarNutriente(alimento.gordurasPor100g * fator),
    });
  };

  const invalidarRefeicoes = async (...datas: string[]) => Promise.all([
    ...[...new Set(datas)].map((data) => client.invalidateQueries({ queryKey: chaveRefeicoes(data) })),
    client.invalidateQueries({ queryKey: ['fitness', 'relatorio'] }),
  ]);

  const salvarComoPadrao = async () => {
    if (!chaveModeloPadrao) {
      Alert.alert('Conta ainda carregando', 'Aguarde o perfil carregar e tente novamente.');
      return;
    }
    if (!refeicoes.data?.length) {
      Alert.alert('Nenhuma refeição', 'Adicione refeições ao dia antes de salvar um padrão.');
      return;
    }
    try {
      const modelo = criarModelo(refeicoes.data);
      await AsyncStorage.setItem(chaveModeloPadrao, JSON.stringify(modelo));
      setModeloPadrao(modelo);
      setEstadoModeloPadrao({ chave: chaveModeloPadrao, existe: true });
      Alert.alert('Padrão salvo', 'A dieta foi salva neste aparelho e poderá ser reutilizada ao repetir refeições.');
    } catch {
      Alert.alert('Não foi possível salvar', 'O aparelho não conseguiu armazenar o padrão da dieta.');
    }
  };

  const confirmarRemocaoPadrao = () => {
    if (!chaveModeloPadrao) return;
    Alert.alert(
      'Remover padrão salvo?',
      'Isso remove somente o modelo salvo neste aparelho. As refeições já registradas nos dias do calendário não serão alteradas.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Remover padrão',
          style: 'destructive',
          onPress: () => {
            void AsyncStorage.removeItem(chaveModeloPadrao).then(() => {
              setModeloPadrao(null);
              setEstadoModeloPadrao({ chave: chaveModeloPadrao, existe: false });
              setFonteRepeticao('dia');
              Alert.alert('Padrão removido', 'As refeições registradas continuam disponíveis no calendário.');
            }).catch(() => {
              Alert.alert('Não foi possível remover', 'O padrão salvo continua neste aparelho. Tente novamente.');
            });
          },
        },
      ],
    );
  };

  const abrirRepeticao = async () => {
    setMensagemAcao(null);
    setDataDestino(proximaDataISO(dataSelecionada));
    setFonteRepeticao('dia');
    setModeloPadrao(null);
    if (chaveModeloPadrao) {
      try {
        const salvo = await AsyncStorage.getItem(chaveModeloPadrao);
        if (salvo) {
          const modelo: unknown = JSON.parse(salvo);
          if (Array.isArray(modelo)) setModeloPadrao(modelo as RefeicaoModelo[]);
          setEstadoModeloPadrao({ chave: chaveModeloPadrao, existe: true });
        } else {
          setEstadoModeloPadrao({ chave: chaveModeloPadrao, existe: false });
        }
      } catch {
        setMensagemAcao('O padrão salvo não pôde ser lido. Ainda é possível repetir as refeições desta data.');
      }
    }
    setPainelDieta('repetir');
  };

  const editarAlimentoSelecionado = (refeicao: RefeicaoDia, alimento: AlimentoDia) => {
    setAlimentoSelecionado({ refeicao, alimento });
    setRascunhoAlimento({ nome: alimento.nome, quantidade: alimento.quantidade,
      proteinas: String(alimento.proteinas), carboidratos: String(alimento.carboidratos), gorduras: String(alimento.gorduras) });
    setMensagemAcao(null);
    setPainelDieta('editar-alimento');
  };

  const salvarEdicaoAlimento = async () => {
    if (!alimentoSelecionado) return;
    const proteinas = numeroDigitado(rascunhoAlimento.proteinas);
    const carboidratos = numeroDigitado(rascunhoAlimento.carboidratos);
    const gorduras = numeroDigitado(rascunhoAlimento.gorduras);
    if (!rascunhoAlimento.nome.trim() || rascunhoAlimento.nome.trim().length > 100 || !rascunhoAlimento.quantidade.trim() || proteinas === null || carboidratos === null || gorduras === null) {
      setMensagemAcao('Informe nome, quantidade e valores de macros iguais ou maiores que zero.');
      return;
    }
    if (proteinas > 1000 || carboidratos > 1500 || gorduras > 500) {
      setMensagemAcao('Confira os limites: proteínas até 1.000 g, carboidratos até 1.500 g e gorduras até 500 g.');
      return;
    }
    setProcessandoAcao(true);
    setMensagemAcao(null);
    try {
      await editarAlimento(alimentoSelecionado.refeicao.id, alimentoSelecionado.alimento.id, {
        nome: rascunhoAlimento.nome.trim(), quantidade: rascunhoAlimento.quantidade.trim(),
        calorias: Math.round(proteinas * 4 + carboidratos * 4 + gorduras * 9), proteinas, carboidratos, gorduras,
      });
      await invalidarRefeicoes(alimentoSelecionado.refeicao.data);
      setPainelDieta(null);
      setAlimentoSelecionado(null);
    } catch {
      setMensagemAcao('Não foi possível salvar as alterações do alimento. Confira os valores e tente novamente.');
    } finally {
      setProcessandoAcao(false);
    }
  };

  const confirmarRemocaoAlimento = (refeicao: RefeicaoDia, alimento: AlimentoDia) => Alert.alert(
    'Remover alimento?', `Remover ${alimento.nome} de ${refeicao.nome}?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Remover', style: 'destructive', onPress: () => { void (async () => {
        try {
          await removerAlimento(refeicao.id, alimento.id);
          await invalidarRefeicoes(refeicao.data);
          Alert.alert('Alimento removido', `${alimento.nome} foi removido da refeição.`);
        } catch {
          Alert.alert('Não foi possível remover', 'Tente novamente. O alimento continua registrado.');
        }
      })(); } },
    ],
  );

  const abrirTransferenciaAlimento = (acao: 'copiar' | 'mover', refeicao: RefeicaoDia, alimento: AlimentoDia) => {
    setAlimentoSelecionado({ refeicao, alimento });
    setAcaoTransferencia(acao);
    setMensagemAcao(null);
    setPainelDieta('transferir-alimento');
  };

  const transferirAlimento = async (destino: RefeicaoDia) => {
    if (!alimentoSelecionado || destino.id === alimentoSelecionado.refeicao.id) return;
    setProcessandoAcao(true);
    setMensagemAcao(null);
    let copiado = false;
    try {
      const { refeicao, alimento } = alimentoSelecionado;
      await adicionarAlimento(destino.id, {
        nome: alimento.nome, porcao: alimento.quantidade, calorias: alimento.calorias,
        proteinas: alimento.proteinas, carboidratos: alimento.carboidratos, gorduras: alimento.gorduras,
      });
      copiado = true;
      if (acaoTransferencia === 'mover') await removerAlimento(refeicao.id, alimento.id);
      await invalidarRefeicoes(refeicao.data, destino.data);
      setPainelDieta(null);
      setAlimentoSelecionado(null);
      Alert.alert(acaoTransferencia === 'mover' ? 'Alimento movido' : 'Alimento copiado', `${alimento.nome} foi ${acaoTransferencia === 'mover' ? 'movido' : 'copiado'} para ${destino.nome}.`);
    } catch (error) {
      await invalidarRefeicoes(alimentoSelecionado.refeicao.data, destino.data);
      const status = (error as { status?: number }).status;
      setMensagemAcao(copiado && acaoTransferencia === 'mover'
        ? 'O alimento foi copiado para o destino, mas não saiu da refeição original. Confira os dois cards.'
        : status === 409 ? 'Esse alimento já existe nessa refeição com a mesma porção.' : 'Não foi possível concluir a ação. Tente novamente.');
    } finally {
      setProcessandoAcao(false);
    }
  };

  const abrirEdicaoRefeicao = (refeicao: RefeicaoDia) => {
    setRefeicaoSelecionada(refeicao);
    setNomeRefeicaoEdicao(refeicao.nome);
    setHorarioRefeicaoEdicao(refeicao.horario ?? '');
    setMensagemAcao(null);
    setPainelDieta('editar-refeicao');
  };

  const salvarEdicaoRefeicao = async () => {
    if (!refeicaoSelecionada || !nomeRefeicaoEdicao.trim()) {
      setMensagemAcao('Informe o nome da refeição.');
      return;
    }
    if (!horarioValido(horarioRefeicaoEdicao)) {
      setMensagemAcao('Informe o horário no formato HH:mm, entre 00:00 e 23:59.');
      return;
    }
    setProcessandoAcao(true);
    setMensagemAcao(null);
    try {
      await editarRefeicao(refeicaoSelecionada.id, refeicaoSelecionada.data, nomeRefeicaoEdicao.trim(), horarioRefeicaoEdicao.trim());
      await invalidarRefeicoes(refeicaoSelecionada.data);
      setPainelDieta('gerenciar');
      setRefeicaoSelecionada(null);
    } catch (error) {
      setMensagemAcao((error as { status?: number }).status === 409 ? 'Já existe uma refeição com esse nome nessa data.' : 'Não foi possível atualizar a refeição.');
    } finally {
      setProcessandoAcao(false);
    }
  };

  const confirmarRemocaoRefeicao = (refeicao: RefeicaoDia) => Alert.alert(
    'Remover refeição?', `A refeição ${refeicao.nome} e seus alimentos serão excluídos.`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Remover', style: 'destructive', onPress: () => { void (async () => {
        try {
          await removerRefeicao(refeicao.id);
          await invalidarRefeicoes(refeicao.data);
          Alert.alert('Refeição removida', `${refeicao.nome} foi removida.`);
        } catch {
          Alert.alert('Não foi possível remover', 'Tente novamente. A refeição continua registrada.');
        }
      })(); } },
    ],
  );

  const repetirRefeicoes = async () => {
    const modelo = fonteRepeticao === 'padrao' ? modeloPadrao : criarModelo(refeicoes.data ?? []);
    if (!modelo?.length) {
      setMensagemAcao(fonteRepeticao === 'padrao' ? 'Salve uma dieta como padrão antes de reutilizá-la.' : 'Não há refeições nesta data para repetir.');
      return;
    }
    if (dataDestino === dataSelecionada) {
      setMensagemAcao('Escolha uma data diferente da data de origem.');
      return;
    }
    setProcessandoAcao(true);
    setMensagemAcao(null);
    let refeicoesCriadas = 0;
    try {
      for (const refeicao of modelo) {
        const criada = await criarRefeicao(dataDestino, refeicao.nome, refeicao.horario ?? '');
        refeicoesCriadas += 1;
        for (const alimento of refeicao.alimentos) {
          await adicionarAlimento(criada.id, {
            nome: alimento.nome, porcao: alimento.quantidade, calorias: alimento.calorias,
            proteinas: alimento.proteinas, carboidratos: alimento.carboidratos, gorduras: alimento.gorduras,
          });
        }
      }
      await invalidarRefeicoes(dataDestino);
      setPainelDieta(null);
      Alert.alert('Refeições repetidas', `A dieta foi copiada para ${formatarDataDieta(dataDestino)}.`);
    } catch (error) {
      await invalidarRefeicoes(dataDestino);
      const status = (error as { status?: number }).status;
      setMensagemAcao(refeicoesCriadas > 0
        ? `${refeicoesCriadas} refeição(ões) já foram criadas. A repetição parou ao ocorrer um erro; confira a data escolhida antes de tentar novamente.`
        : status === 409 ? 'Já existe uma refeição com esse nome na data escolhida.' : 'Não foi possível repetir as refeições. Tente novamente.');
    } finally {
      setProcessandoAcao(false);
    }
  };

  const exportarDieta = async () => {
    const linhas = (refeicoes.data ?? []).flatMap((refeicao) => [
      `${refeicao.horario ? `${refeicao.horario} · ` : ''}${refeicao.nome}`,
      ...refeicao.alimentos.map((alimento) => `  • ${alimento.nome} — ${alimento.quantidade}, ${alimento.calorias} kcal`),
    ]);
    const texto = [`Dieta de ${formatarDataDieta(dataSelecionada)}`, '', ...linhas,
      '', `Total: ${totais.calorias} kcal · P ${totais.proteinas.toFixed(1)} g · C ${totais.carboidratos.toFixed(1)} g · G ${totais.gorduras.toFixed(1)} g`].join('\n');
    try {
      await Share.share({ title: 'Resumo da dieta', message: texto });
    } catch {
      Alert.alert('Não foi possível exportar', 'Tente compartilhar o resumo novamente.');
    }
  };

  const confirmarLimpezaDia = () => {
    const lista = refeicoes.data ?? [];
    if (!lista.length) {
      Alert.alert('Dia sem refeições', 'Não há refeições para remover nesta data.');
      return;
    }
    Alert.alert('Limpar refeições do dia?', `Serão removidas ${lista.length} refeições e todos os alimentos delas. O registro de água será mantido.`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Limpar dia', style: 'destructive', onPress: () => { void (async () => {
        setProcessandoAcao(true);
        let removidas = 0;
        try {
          for (const refeicao of lista) {
            await removerRefeicao(refeicao.id);
            removidas += 1;
          }
          await invalidarRefeicoes(dataSelecionada);
          Alert.alert('Dia limpo', 'As refeições e seus alimentos foram removidos. A água foi mantida.');
        } catch {
          await invalidarRefeicoes(dataSelecionada);
          Alert.alert('Limpeza parcial', `${removidas} de ${lista.length} refeições foram removidas. Atualizei a tela para mostrar o estado atual.`);
        } finally {
          setProcessandoAcao(false);
        }
      })(); } },
    ]);
  };

  return <PainelMobile>
    <View style={styles.cabecalhoPagina}>
      <View style={styles.tituloComMeta}>
        <View style={styles.textoCabecalhoPagina}>
          <Text accessibilityRole="header" style={[styles.tituloPagina, { color: palette.textPrimary }]}>Plano Alimentar</Text>
          <Text style={[styles.descricaoPagina, { color: palette.textSecondary }]}>Acompanhe sua alimentação diária, metas nutricionais e hidratação.</Text>
        </View>
        <Pressable accessibilityRole="button" onPress={abrirEdicaoMetas} style={[styles.botaoDefinirMeta, { backgroundColor: palette.primary }]}>
        <Pencil size={16} color={palette.primaryContent} /><Text style={[styles.textoDefinirMeta, { color: palette.primaryContent }]}>Definir meta</Text>
        </Pressable>
      </View>
    </View>

    <CalendarioSemanal dataSelecionada={dataSelecionada} aoSelecionar={setDataSelecionada} />

    <View style={[styles.cartaoMeta, { backgroundColor: palette.surface, borderColor: palette.border }]}>
      <View style={styles.cabecalhoMeta}><Text accessibilityRole="header" style={[styles.tituloMeta, { color: palette.textPrimary }]}>Meta diária</Text>
        <Pressable accessibilityRole="button" onPress={abrirEdicaoMetas} style={[styles.botaoEditarMeta, { backgroundColor: palette.surfaceMuted }]}><Text style={[styles.textoEditarMeta, { color: palette.primary }]}>Editar</Text></Pressable></View>
      <View style={styles.anelMetaCentral}><AnelMeta consumido={totais.calorias} meta={metas.data?.calorias ?? null} restante={Math.max((metas.data?.calorias ?? 0) - totais.calorias, 0)} /></View>
      <View style={styles.resumoMetaRodape}>
        <View style={styles.itemMetaRodape}><Text style={[styles.labelMeta, { color: palette.textSecondary }]}>Meta</Text><Text style={[styles.valorMeta, { color: palette.textPrimary }]}>{metas.data?.calorias?.toLocaleString('pt-BR') ?? '—'} kcal</Text></View>
        <View style={styles.itemMetaRodape}><Text style={[styles.labelMeta, { color: palette.textSecondary }]}>Consumido</Text><Text style={[styles.valorMeta, { color: palette.textPrimary }]}>{totais.calorias.toLocaleString('pt-BR')} kcal</Text></View>
      </View>
      {metas.isLoading ? <ActivityIndicator color={palette.primary} /> : null}
      {metas.isError ? <AuthMessage alert>Não foi possível carregar suas metas nutricionais.</AuthMessage> : null}
      {falha ? <AuthButton label="Atualizar dados" secondary disabled={refeicoes.isFetching || agua.isFetching || metas.isFetching} onPress={tentarNovamente} /> : null}
    </View>

    <View style={styles.gradeMacros}>
      <CartaoMacro titulo="Calorias" consumido={totais.calorias} meta={metas.data?.calorias ?? null} unidade=" kcal" cor={semanticColors.calories} fundo="#fee2e2" icone={<Flame size={16} color={semanticColors.calories} />} />
      <CartaoMacro titulo="Proteínas" consumido={totais.proteinas} meta={metas.data?.proteinas ?? null} unidade="g" cor={semanticColors.protein} fundo="#dbeafe" icone={<Beef size={16} color={semanticColors.protein} />} />
      <CartaoMacro titulo="Carboidratos" consumido={totais.carboidratos} meta={metas.data?.carboidratos ?? null} unidade="g" cor={semanticColors.carbohydrate} fundo="#fef3c7" icone={<Wheat size={16} color={semanticColors.carbohydrate} />} />
      <CartaoMacro titulo="Gorduras" consumido={totais.gorduras} meta={metas.data?.gorduras ?? null} unidade="g" cor={semanticColors.fat} fundo="#fce7f3" icone={<Droplet size={16} color={semanticColors.fat} />} />
    </View>

    <View style={[styles.cartaoAgua, { backgroundColor: palette.surface, borderColor: palette.border }]}>
      <View style={styles.cabecalhoAgua}>
        <View style={[styles.iconeTituloAgua, { backgroundColor: palette.surface }]}><Droplet size={18} color={semanticColors.water} /></View>
        <Text accessibilityRole="header" style={[styles.tituloAgua, { color: palette.textPrimary }]}>Consumo de Água</Text>
      </View>
      <View style={styles.aguaResumo}>
        <View style={styles.aguaDetalhe}>
          <Text style={[styles.valorAgua, { color: palette.textPrimary }]}>{(aguaMl / 1000).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} L</Text>
          <Text style={[styles.descricaoPagina, { color: palette.textSecondary }]}>de {((metas.data?.aguaMl ?? 0) / 1000).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} L</Text>
        </View>
        <View style={[styles.anelAgua, { borderColor: palette.surface, backgroundColor: palette.background }]}><Text style={[styles.percentualAgua, { color: semanticColors.water }]}>{metas.data?.aguaMl ? Math.min(Math.round(aguaMl / metas.data.aguaMl * 100), 100) : 0}%</Text></View>
      </View>
      <View style={styles.acoesAgua}>{[200, 300, 500].map((ml) => <Pressable key={ml} accessibilityRole="button" accessibilityLabel={`Adicionar ${ml} ml de água`} disabled={registrarAgua.isPending} onPress={() => registrarAgua.mutate({ data: dataSelecionada, ml })} style={({ pressed }) => [styles.botaoAgua, { backgroundColor: palette.surface, borderColor: palette.border, opacity: registrarAgua.isPending ? 0.55 : pressed ? 0.7 : 1 }]}>
        <Droplet size={15} color={semanticColors.water} /><Text style={[styles.textoAgua, { color: palette.textPrimary }]}>{ml} ml</Text>
      </Pressable>)}</View>
      <Pressable accessibilityRole="button" disabled={registrarAgua.isPending} onPress={() => { setErroAguaManual(null); setQuantidadeAguaManual(''); setModalAguaVisivel(true); }} style={({ pressed }) => [styles.botaoAdicionarAguaManual, { backgroundColor: palette.surface, borderColor: palette.border, opacity: pressed ? 0.72 : 1 }]}>
        <Plus size={16} color={semanticColors.water} /><Text style={[styles.textoAgua, { color: semanticColors.water }]}>Adicionar quantidade manual</Text>
      </Pressable>
      {registrarAgua.isPending ? <Text style={[styles.detalheAgua, { color: palette.textSecondary }]}>Salvando consumo…</Text> : null}
      {erroAguaManual ? <AuthMessage alert>{erroAguaManual}</AuthMessage> : null}
    </View>

    <View style={[styles.accordion, { backgroundColor: palette.surface, borderColor: palette.border }]}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: buscaAssistidaAberta }} onPress={() => setBuscaAssistidaAberta((aberta) => !aberta)} style={styles.accordionCabecalho}>
        <View style={styles.accordionTituloArea}><View style={[styles.iconeBuscaFoto, { backgroundColor: palette.surfaceMuted }]}><Camera size={17} color={palette.primary} /></View><View style={styles.textoBuscaFoto}><Text style={[styles.accordionTitulo, { color: palette.textPrimary }]}>Fotografar refeição (IA)</Text><Text style={[styles.detalheAgua, { color: palette.textSecondary }]}>Identifique macros por foto ou busque alimentos</Text></View></View>
        {buscaAssistidaAberta ? <ChevronUp size={18} color={palette.textSecondary} /> : <ChevronDown size={18} color={palette.textSecondary} />}
      </Pressable>
      {buscaAssistidaAberta ? <View style={styles.accordionConteudo}>
        <TextoPainel>Selecione uma refeição para buscar alimentos no catálogo, Open Food Facts ou estimar o prato com IA.</TextoPainel>
        {refeicoes.data?.length ? <View style={styles.destinosBusca}>{refeicoes.data.map((refeicao) => <BotaoAcaoDieta key={refeicao.id} label={`${refeicao.nome}${refeicao.horario ? ` · ${refeicao.horario}` : ''}`} selected={refeicaoAtiva?.id === refeicao.id} onPress={() => selecionarRefeicaoBusca(refeicao)} />)}</View>
          : <AuthButton label="Criar refeição para adicionar alimentos" secondary onPress={abrirNovaRefeicao} />}
        {refeicaoAtiva ? <AuthMessage>Refeição selecionada: {refeicaoAtiva.nome}</AuthMessage> : <AuthMessage>Crie ou selecione uma refeição antes de buscar alimentos.</AuthMessage>}
        <AuthField label="Buscar alimento" value={busca} onChangeText={setBusca} placeholder="Ex.: leite, arroz ou 100 g de frango" returnKeyType="search" onSubmitEditing={pesquisarEmTodasAsFontes} />
        <AuthButton label="Buscar em todas as fontes" onPress={pesquisarEmTodasAsFontes} disabled={!refeicaoAtiva || pesquisarCatalogoOpenFoodFacts.isPending || pesquisar.isPending} busy={pesquisarCatalogoOpenFoodFacts.isPending || pesquisar.isPending} />
        {mensagemModal ? <AuthMessage alert>{mensagemModal}</AuthMessage> : null}
        {pesquisarCatalogoOpenFoodFacts.isError ? <AuthMessage alert>O Open Food Facts não respondeu. Os resultados do sistema continuam disponíveis.</AuthMessage> : null}
        {pesquisarCatalogoOpenFoodFacts.data?.map((alimento) => {
          const porcaoGramas = lerPorcaoGramas(porcoesOpenFoodFacts[alimento.id] ?? '100');
          return <View key={alimento.id} style={[styles.sugestao, { borderColor: palette.border }]}>
            <Text style={[styles.nomeSugestao, { color: palette.textPrimary }]}>{alimento.nome}</Text>
            <Text style={[styles.detalheSugestao, { color: palette.textSecondary }]}>{formatarNumero(alimento.caloriasPor100g)} kcal/100g · P {formatarNumero(alimento.proteinasPor100g)} · C {formatarNumero(alimento.carboidratosPor100g)} · G {formatarNumero(alimento.gordurasPor100g)}</Text>
            <AuthField label="Porção em gramas" value={porcoesOpenFoodFacts[alimento.id] ?? '100'} onChangeText={(valor) => setPorcoesOpenFoodFacts((atual) => ({ ...atual, [alimento.id]: valor }))} keyboardType="decimal-pad" inputMode="decimal" />
            <AuthButton label="Adicionar à refeição" disabled={!refeicaoAtiva || porcaoGramas === null || incluirAlimento.isPending} onPress={() => adicionarAlimentoOpenFoodFacts(alimento)} busy={incluirAlimento.isPending} />
          </View>;
        })}
        {pesquisar.data?.map((alimento, index) => <View key={`${alimento.nome}-${alimento.porcao}-${index}`} style={[styles.sugestao, { borderColor: palette.border }]}>
          <Text style={[styles.nomeSugestao, { color: palette.textPrimary }]}>{alimento.nome}</Text>
          <Text style={[styles.detalheSugestao, { color: palette.textSecondary }]}>{alimento.porcao || 'porção não informada'} · {alimento.calorias} kcal · P {alimento.proteinas} g · C {alimento.carboidratos} g · G {alimento.gorduras} g</Text>
          <AuthButton label="Adicionar à refeição" disabled={!refeicaoAtiva || incluirAlimento.isPending} onPress={() => incluirAlimento.mutate(alimento)} busy={incluirAlimento.isPending} />
        </View>)}
        {pesquisar.isError ? <AuthMessage alert>A busca do catálogo do sistema falhou. Tente novamente.</AuthMessage> : null}
        {incluirAlimento.isError ? <AuthMessage alert>Não foi possível adicionar o alimento. Confira a conexão e tente novamente.</AuthMessage> : null}
        <View style={styles.acoesFoto}>
          <Pressable accessibilityRole="button" disabled={!refeicaoAtiva || analisarFoto.isPending || salvandoAlimentosFoto} onPress={() => { if (refeicaoAtiva) void escolherFotoPrato('camera'); }} style={[styles.botaoFotoLucide, { borderColor: palette.border, backgroundColor: palette.surfaceMuted }]}>
            <Camera size={18} color={palette.primary} /><Text style={[styles.textoBotaoFoto, { color: palette.textPrimary }]}>Fotografar prato</Text>
          </Pressable>
          <Pressable accessibilityRole="button" disabled={!refeicaoAtiva || analisarFoto.isPending || salvandoAlimentosFoto} onPress={() => { if (refeicaoAtiva) void escolherFotoPrato('galeria'); }} style={[styles.botaoFotoLucide, { borderColor: palette.border, backgroundColor: palette.surfaceMuted }]}>
            <Images size={18} color={palette.primary} /><Text style={[styles.textoBotaoFoto, { color: palette.textPrimary }]}>Escolher da galeria</Text>
          </Pressable>
        </View>
        {fotoPrato ? <Image accessibilityLabel="Prévia da foto do prato" source={{ uri: fotoPrato.uri }} resizeMode="cover" style={styles.previaFotoPrato} /> : null}
        {analisarFoto.isPending ? <View style={styles.carregandoFoto}><ActivityIndicator color={palette.primary} /><Text style={[styles.detalheSugestao, { color: palette.textSecondary }]}>Analisando prato com IA...</Text></View> : null}
        {erroFoto ? <AuthMessage alert>{erroFoto}</AuthMessage> : null}
        {mensagemFoto ? <AuthMessage>{mensagemFoto}</AuthMessage> : null}
        {alimentosFoto.map((item) => <View key={item.chave} style={[styles.sugestao, { borderColor: palette.border }]}>
          <View style={styles.cabecalhoRascunhoFoto}><Text style={[styles.nomeSugestao, { color: palette.textPrimary }]}>{item.nome}</Text><Pressable accessibilityRole="button" onPress={() => removerRascunhoFoto(item.chave)}><X size={19} color={semanticColors.danger} /></Pressable></View>
          <AuthField label="Quantidade / porção" value={item.quantidade} onChangeText={(valor) => atualizarCampoFoto(item.chave, 'quantidade', valor)} />
          <View style={styles.camposFoto}><View style={styles.campoFoto}><AuthField label="Calorias" value={item.calorias} onChangeText={(valor) => atualizarCampoFoto(item.chave, 'calorias', valor)} keyboardType="number-pad" inputMode="numeric" /></View><View style={styles.campoFoto}><AuthField label="Proteínas (g)" value={item.proteinas} onChangeText={(valor) => atualizarCampoFoto(item.chave, 'proteinas', valor)} keyboardType="decimal-pad" inputMode="decimal" /></View></View>
          <View style={styles.camposFoto}><View style={styles.campoFoto}><AuthField label="Carboidratos (g)" value={item.carboidratos} onChangeText={(valor) => atualizarCampoFoto(item.chave, 'carboidratos', valor)} keyboardType="decimal-pad" inputMode="decimal" /></View><View style={styles.campoFoto}><AuthField label="Gorduras (g)" value={item.gorduras} onChangeText={(valor) => atualizarCampoFoto(item.chave, 'gorduras', valor)} keyboardType="decimal-pad" inputMode="decimal" /></View></View>
        </View>)}
        {alimentosFoto.length > 0 ? <AuthButton label={`Salvar ${alimentosFoto.length} alimento(s) na refeição`} disabled={!refeicaoAtiva || salvandoAlimentosFoto || analisarFoto.isPending} busy={salvandoAlimentosFoto} onPress={() => { void salvarAlimentosFoto(); }} /> : null}
      </View> : null}
    </View>

    <View style={[styles.accordion, { backgroundColor: palette.surface, borderColor: palette.border }]}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: acoesDietaAberta }} onPress={() => setAcoesDietaAberta((aberta) => !aberta)} style={styles.accordionCabecalho}>
        <Text style={[styles.accordionTitulo, { color: palette.textPrimary }]}>Ações da dieta</Text>
        {acoesDietaAberta ? <ChevronUp size={18} color={palette.textSecondary} /> : <ChevronDown size={18} color={palette.textSecondary} />}
      </Pressable>
      {acoesDietaAberta ? <View style={styles.acoesDieta}>
        <BotaoAcaoDieta label="Salvar dieta como padrão" disabled={processandoAcao} onPress={() => { void salvarComoPadrao(); }} />
        {temModeloPadrao ? <BotaoAcaoDieta label="Remover padrão salvo" destructive disabled={processandoAcao} onPress={confirmarRemocaoPadrao} /> : null}
        <BotaoAcaoDieta label="Gerenciar refeições" disabled={processandoAcao} onPress={() => { setMensagemAcao(null); setPainelDieta('gerenciar'); }} />
        <BotaoAcaoDieta label="Repetir refeições em outro dia" disabled={processandoAcao || refeicoes.isLoading} onPress={() => { void abrirRepeticao(); }} />
        <BotaoAcaoDieta label="Exportar dieta" disabled={processandoAcao || refeicoes.isLoading} onPress={() => { void exportarDieta(); }} />
        <BotaoAcaoDieta label="Limpar refeições do dia" destructive disabled={processandoAcao || refeicoes.isLoading} onPress={confirmarLimpezaDia} />
      </View> : null}
    </View>

    <CartaoMobile titulo="Refeições do dia">
      <AuthButton label="+ Criar refeição" onPress={abrirNovaRefeicao} />
      {refeicoes.data?.length ? refeicoes.data.map((refeicao) => <CartaoRefeicao key={refeicao.id} refeicao={refeicao}
        palette={palette} busy={concluir.isPending || processandoAcao} onConcluir={() => concluir.mutate({ id: refeicao.id, data: dataSelecionada })} onAdicionar={() => abrirAdicionarAlimento(refeicao)}
        onEditarAlimento={(alimento) => editarAlimentoSelecionado(refeicao, alimento)}
        onCopiarAlimento={(alimento) => abrirTransferenciaAlimento('copiar', refeicao, alimento)}
        onMoverAlimento={(alimento) => abrirTransferenciaAlimento('mover', refeicao, alimento)}
        onRemoverAlimento={(alimento) => confirmarRemocaoAlimento(refeicao, alimento)} />)
        : !refeicoes.isLoading && !refeicoes.isError ? <TextoPainel>Nenhuma refeição registrada nesta data. As refeições cadastradas no sistema aparecerão aqui.</TextoPainel> : null}
      {concluir.isError ? <AuthMessage alert>Não foi possível atualizar o status da refeição.</AuthMessage> : null}
      {refeicoes.isError ? <TextoPainel>O histórico de refeições não pôde ser carregado.</TextoPainel> : null}
    </CartaoMobile>

    <ResumoNutricional totais={totais} metas={metas.data} />

    <CartaoMobile titulo="Distribuição de Macronutrientes">
      {refeicoes.isLoading ? <ActivityIndicator color={palette.primary} /> : refeicoes.isError
        ? <TextoPainel>Não foi possível calcular os macronutrientes desta data.</TextoPainel>
        : <DistribuicaoMacronutrientes totais={totais} />}
    </CartaoMobile>

    <AnalisesHistoricoDieta />

    <Modal visible={modalMetasVisivel} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setModalMetasVisivel(false)}>
      <KeyboardAvoidingView style={[styles.modalFundo, { backgroundColor: palette.background }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.modalConteudo} keyboardShouldPersistTaps="handled">
          <View style={styles.modalCabecalho}><Text accessibilityRole="header" style={[styles.modalTitulo, { color: palette.textPrimary }]}>Definir metas diárias</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Fechar" onPress={() => setModalMetasVisivel(false)} style={styles.fechar}><X size={20} color={palette.textPrimary} /></Pressable></View>
          <TextoPainel>Informe metas inteiras. Os limites de cada campo são validados antes de salvar no seu perfil.</TextoPainel>
          {chavesMetas.map((campo) => <AuthField key={campo} label={metasCampos[campo].rotulo} value={metasEdicao[campo]} onChangeText={(valor) => setMetasEdicao((atual) => ({ ...atual, [campo]: valor }))} keyboardType="number-pad" inputMode="numeric" />)}
          {salvarMetas.isError ? <AuthMessage alert>Não foi possível salvar suas metas. Confira os valores e tente novamente.</AuthMessage> : null}
          <AuthButton label="Salvar metas" onPress={confirmarMetas} busy={salvarMetas.isPending} disabled={salvarMetas.isPending} />
          <AuthButton label="Cancelar" secondary onPress={() => setModalMetasVisivel(false)} disabled={salvarMetas.isPending} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>

    <Modal visible={modalAguaVisivel} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setModalAguaVisivel(false)}>
      <KeyboardAvoidingView style={[styles.modalFundo, { backgroundColor: palette.background }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.modalConteudo} keyboardShouldPersistTaps="handled">
          <View style={styles.modalCabecalho}>
            <Text accessibilityRole="header" style={[styles.modalTitulo, { color: palette.textPrimary }]}>Adicionar água</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Fechar" onPress={() => setModalAguaVisivel(false)} style={styles.fechar}>
              <X size={20} color={palette.textPrimary} />
            </Pressable>
          </View>
          <TextoPainel>Informe quanto bebeu. O registro será salvo para {formatarDataDieta(dataSelecionada)}.</TextoPainel>
          <AuthField label="Quantidade em mililitros" value={quantidadeAguaManual} onChangeText={(valor) => { setQuantidadeAguaManual(valor.replace(/\D/g, '').slice(0, 4)); setErroAguaManual(null); }} placeholder="Ex.: 350" keyboardType="number-pad" inputMode="numeric" maxLength={4} />
          <TextoPainel>Você pode registrar de 1 a 5.000 ml por vez.</TextoPainel>
          {erroAguaManual ? <AuthMessage alert>{erroAguaManual}</AuthMessage> : null}
          <AuthButton label="Salvar consumo" onPress={confirmarAguaManual} busy={registrarAgua.isPending} disabled={registrarAgua.isPending} />
          <AuthButton label="Cancelar" secondary onPress={() => setModalAguaVisivel(false)} disabled={registrarAgua.isPending} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>

    <Modal visible={modalVisivel} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setModalVisivel(false)}>
      <KeyboardAvoidingView style={[styles.modalFundo, { backgroundColor: palette.background }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.modalConteudo} keyboardShouldPersistTaps="handled">
          <View style={styles.modalCabecalho}><Text accessibilityRole="header" style={[styles.modalTitulo, { color: palette.textPrimary }]}>{refeicaoAtiva ? `Adicionar alimento · ${refeicaoAtiva.nome}` : 'Nova refeição'}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Fechar" onPress={() => setModalVisivel(false)} style={styles.fechar}><Text style={{ color: palette.textPrimary, fontSize: 20 }}>×</Text></Pressable></View>
          {!refeicaoAtiva ? <>
            <AuthField label="Nome da refeição" value={nomeRefeicao} onChangeText={setNomeRefeicao} placeholder="Ex.: Café da manhã" maxLength={100} />
            <Text style={[styles.rotulo, { color: palette.textPrimary }]}>Horários sugeridos</Text>
            <View style={styles.horariosRefeicao}>{HORARIOS_REFEICAO_PADRAO.map((item) => {
              const selecionado = horario === item.value;
              return <Pressable key={item.value} accessibilityRole="radio" accessibilityState={{ checked: selecionado }} onPress={() => {
                setHorario(item.value);
                if (!nomeRefeicao.trim()) setNomeRefeicao(item.label);
                setMensagemModal(null);
              }} style={[styles.opcaoHorario, { backgroundColor: selecionado ? palette.primary : palette.surface, borderColor: selecionado ? palette.primary : palette.border }]}>
                <Text style={[styles.labelOpcaoHorario, { color: selecionado ? palette.primaryContent : palette.textPrimary }]}>{item.label}</Text>
                <Text style={[styles.horarioOpcaoHorario, { color: selecionado ? palette.primaryContent : palette.textSecondary }]}>{item.value}</Text>
              </Pressable>;
            })}</View>
            <AuthField label="Horário (opcional)" value={horario} onChangeText={(valor) => { setHorario(formatarHorario(valor)); setMensagemModal(null); }} placeholder="08:00" keyboardType="numbers-and-punctuation" maxLength={5} />
            {!horarioValido(horario) ? <AuthMessage alert>Informe o horário no formato HH:mm, entre 00:00 e 23:59.</AuthMessage> : null}
            {mensagemModal ? <AuthMessage alert>{mensagemModal}</AuthMessage> : null}
            {criar.isError ? <AuthMessage alert>{(criar.error as { status?: number })?.status === 409 ? 'Já existe uma refeição com esse nome hoje.' : 'Não foi possível criar a refeição. Confira os dados e tente novamente.'}</AuthMessage> : null}
            <AuthButton label="Criar refeição" onPress={() => { if (!nomeRefeicao.trim()) { setMensagemModal('Informe um nome para a refeição.'); return; } if (!horarioValido(horario)) { setMensagemModal('Informe o horário no formato HH:mm, entre 00:00 e 23:59.'); return; } criar.mutate({ data: dataSelecionada, nome: nomeRefeicao.trim(), horario: horario.trim() }); }} busy={criar.isPending} />
          </> : null}
          {refeicaoAtiva ? <>
            <AuthMessage>Busque alimentos no catálogo e no Open Food Facts ou fotografe o prato para estimar porções e macronutrientes com IA.</AuthMessage>
            <View style={[styles.analiseFoto, { backgroundColor: palette.background, borderColor: palette.border }]}>
              <Text style={[styles.nomeSugestao, { color: palette.textPrimary }]}>Analisar prato com IA</Text>
              <Text style={[styles.detalheSugestao, { color: palette.textSecondary }]}>A estimativa será exibida para revisão antes de ser adicionada à dieta.</Text>
              <View style={styles.acoesFoto}>
                <View style={styles.botaoFoto}><AuthButton label="Fotografar prato (câmera)" secondary
                  disabled={analisarFoto.isPending || salvandoAlimentosFoto} onPress={() => { void escolherFotoPrato('camera'); }} /></View>
                <View style={styles.botaoFoto}><AuthButton label="Escolher da galeria" secondary
                  disabled={analisarFoto.isPending || salvandoAlimentosFoto} onPress={() => { void escolherFotoPrato('galeria'); }} /></View>
              </View>
              {fotoPrato ? <Image accessibilityLabel="Prévia da foto do prato" source={{ uri: fotoPrato.uri }} resizeMode="cover" style={styles.previaFotoPrato} /> : null}
              {analisarFoto.isPending ? <View style={styles.carregandoFoto}>
                <ActivityIndicator color={palette.primaryPressed} />
                <Text style={[styles.detalheSugestao, { color: palette.textSecondary }]}>Analisando prato com IA...</Text>
              </View> : null}
              {erroFoto ? <AuthMessage alert>{erroFoto}</AuthMessage> : null}
              {mensagemFoto ? <AuthMessage>{mensagemFoto}</AuthMessage> : null}
              {alimentosFoto.map((item, index) => <View key={item.chave} style={[styles.sugestao, { borderColor: palette.border }]}>
                <View style={styles.cabecalhoRascunhoFoto}>
                  <Text style={[styles.nomeSugestao, styles.tituloRascunhoFoto, { color: palette.textPrimary }]}>{`Alimento ${index + 1}`}</Text>
                  <Pressable accessibilityRole="button" accessibilityLabel={`Remover ${item.nome} da análise`}
                    disabled={salvandoAlimentosFoto} onPress={() => removerRascunhoFoto(item.chave)} style={styles.removerRascunhoFoto}>
                    <Text style={{ color: semanticColors.danger, fontWeight: '700' }}>Remover</Text>
                  </Pressable>
                </View>
                <AuthField label="Alimento" value={item.nome} onChangeText={(valor) => atualizarCampoFoto(item.chave, 'nome', valor)} maxLength={100} />
                <AuthField label="Quantidade / porção" value={item.quantidade} onChangeText={(valor) => atualizarCampoFoto(item.chave, 'quantidade', valor)} placeholder="Ex.: 150g" maxLength={80} />
                <AuthField label="Calorias (kcal, número inteiro)" value={item.calorias} onChangeText={(valor) => atualizarCampoFoto(item.chave, 'calorias', valor)} keyboardType="number-pad" />
                <AuthField label="Proteínas (g)" value={item.proteinas} onChangeText={(valor) => atualizarCampoFoto(item.chave, 'proteinas', valor)} keyboardType="decimal-pad" />
                <AuthField label="Carboidratos (g)" value={item.carboidratos} onChangeText={(valor) => atualizarCampoFoto(item.chave, 'carboidratos', valor)} keyboardType="decimal-pad" />
                <AuthField label="Gorduras (g)" value={item.gorduras} onChangeText={(valor) => atualizarCampoFoto(item.chave, 'gorduras', valor)} keyboardType="decimal-pad" />
              </View>)}
              {alimentosFoto.length ? <>
                <Text style={[styles.rotulo, { color: palette.textPrimary }]}>Adicionar alimentos à refeição</Text>
                <View style={styles.destinosFoto}>
                  {(refeicoes.data ?? []).map((refeicao) => <View key={refeicao.id} style={styles.destinoFoto}>
                    <BotaoAcaoDieta label={`${refeicao.nome}${refeicao.horario ? ` · ${refeicao.horario}` : ''}`}
                      selected={refeicaoFotoId === refeicao.id} onPress={() => setRefeicaoFotoId(refeicao.id)} />
                  </View>)}
                </View>
                <AuthButton label={`Salvar ${alimentosFoto.length} alimento(s) em ${refeicoes.data?.find((item) => item.id === refeicaoFotoId)?.nome ?? refeicaoAtiva.nome}`}
                  disabled={salvandoAlimentosFoto || analisarFoto.isPending || refeicaoFotoId === null}
                  busy={salvandoAlimentosFoto} onPress={() => { void salvarAlimentosFoto(); }} />
              </> : null}
            </View>
            <AuthField label="Buscar alimento" value={busca} onChangeText={setBusca} placeholder="Ex.: leite, arroz ou 100 g de frango" returnKeyType="search" onSubmitEditing={pesquisarEmTodasAsFontes} />
            <AuthButton label="Buscar em todas as fontes" onPress={pesquisarEmTodasAsFontes}
              busy={pesquisarCatalogoOpenFoodFacts.isPending || pesquisar.isPending}
              disabled={pesquisarCatalogoOpenFoodFacts.isPending || pesquisar.isPending} />
            {pesquisarCatalogoOpenFoodFacts.isError ? <AuthMessage alert>O Open Food Facts não respondeu. Os resultados da busca do sistema continuam disponíveis.</AuthMessage> : null}
            {pesquisarCatalogoOpenFoodFacts.isSuccess && pesquisarCatalogoOpenFoodFacts.data.length === 0 ? <AuthMessage>Nenhum produto com informação nutricional foi encontrado no Open Food Facts.</AuthMessage> : null}
            {pesquisarCatalogoOpenFoodFacts.data?.length ? <>
              <Text style={[styles.nomeSugestao, { color: palette.textPrimary }]}>Produtos · Open Food Facts</Text>
              <AuthMessage>Valores declarados por 100 g. Confira a porção e o rótulo antes de salvar.</AuthMessage>
            </> : null}
            {pesquisarCatalogoOpenFoodFacts.data?.map((alimento) => {
              const porcaoGramas = lerPorcaoGramas(porcoesOpenFoodFacts[alimento.id] ?? '100');
              const fator = porcaoGramas === null ? 0 : porcaoGramas / 100;
              return <View key={alimento.id} style={[styles.sugestao, { borderColor: palette.border }]}>
                <Text style={[styles.nomeSugestao, { color: palette.textPrimary }]}>{alimento.nome}</Text>
                <Text style={[styles.detalheSugestao, { color: palette.textSecondary }]}>
                  Por 100 g · {formatarNumero(alimento.caloriasPor100g)} kcal · P {formatarNumero(alimento.proteinasPor100g)} g · C {formatarNumero(alimento.carboidratosPor100g)} g · G {formatarNumero(alimento.gordurasPor100g)} g
                </Text>
                <AuthField label="Porção em gramas" value={porcoesOpenFoodFacts[alimento.id] ?? '100'}
                  onChangeText={(valor) => setPorcoesOpenFoodFacts((atual) => ({ ...atual, [alimento.id]: valor }))}
                  keyboardType="decimal-pad" inputMode="decimal" />
                {porcaoGramas !== null ? <Text style={[styles.detalheSugestao, { color: palette.textSecondary }]}>
                  Nesta porção · {Math.round(alimento.caloriasPor100g * fator)} kcal · P {formatarNumero(arredondarNutriente(alimento.proteinasPor100g * fator))} g · C {formatarNumero(arredondarNutriente(alimento.carboidratosPor100g * fator))} g · G {formatarNumero(arredondarNutriente(alimento.gordurasPor100g * fator))} g
                </Text> : <AuthMessage alert>Use uma porção entre 1 e 2.000 g.</AuthMessage>}
                <AuthButton label="Adicionar à refeição" onPress={() => adicionarAlimentoOpenFoodFacts(alimento)}
                  disabled={porcaoGramas === null || incluirAlimento.isPending} busy={incluirAlimento.isPending} />
              </View>;
            })}
            {pesquisar.isError ? <AuthMessage alert>A busca do sistema não respondeu. Os produtos do Open Food Facts continuam disponíveis.</AuthMessage> : null}
            {pesquisar.isSuccess && pesquisar.data.length === 0 ? <AuthMessage>Nenhum alimento encontrado no catálogo do sistema para essa descrição.</AuthMessage> : null}
            {pesquisar.data?.length ? <Text style={[styles.nomeSugestao, { color: palette.textPrimary }]}>Alimentos por descrição · catálogo do sistema / Gemini</Text> : null}
            {pesquisar.data?.map((alimento, index) => <View key={`${alimento.nome}-${alimento.porcao}-${index}`} style={[styles.sugestao, { borderColor: palette.border }]}>
              <Text style={[styles.nomeSugestao, { color: palette.textPrimary }]}>{alimento.nome}</Text>
              <Text style={[styles.detalheSugestao, { color: palette.textSecondary }]}>{alimento.porcao || 'porção não informada'} · {alimento.calorias} kcal · P {alimento.proteinas} g · C {alimento.carboidratos} g · G {alimento.gorduras} g</Text>
              <AuthButton label={`Adicionar${alimento.porcao ? ` · ${alimento.porcao}` : ''}`} onPress={() => incluirAlimento.mutate(alimento)} busy={incluirAlimento.isPending} />
            </View>)}
            {incluirAlimento.isError ? <AuthMessage alert>{(incluirAlimento.error as { status?: number })?.status === 409 ? 'Esse alimento e porção já estão registrados nesta refeição.' : 'Não foi possível adicionar o alimento. Tente novamente.'}</AuthMessage> : null}
          </> : null}
          {mensagemModal ? <AuthMessage>{mensagemModal}</AuthMessage> : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>

    <Modal visible={painelDieta !== null} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setPainelDieta(null)}>
      <KeyboardAvoidingView style={[styles.modalFundo, { backgroundColor: palette.background }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.modalConteudo} keyboardShouldPersistTaps="handled">
          <View style={styles.modalCabecalho}>
            <Text accessibilityRole="header" style={[styles.modalTitulo, { color: palette.textPrimary }]}>
              {painelDieta === 'gerenciar' ? 'Gerenciar refeições' : painelDieta === 'repetir' ? 'Repetir refeições'
                : painelDieta === 'editar-alimento' ? 'Editar alimento' : painelDieta === 'transferir-alimento'
                  ? `${acaoTransferencia === 'copiar' ? 'Copiar' : 'Mover'} alimento` : 'Editar refeição'}
            </Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Fechar" onPress={() => setPainelDieta(null)} style={styles.fechar}>
              <Text style={{ color: palette.textPrimary, fontSize: 20 }}>×</Text>
            </Pressable>
          </View>

          {painelDieta === 'gerenciar' ? <>
            <TextoPainel>Edite nome e horário ou remova uma refeição desta data. A remoção também exclui os alimentos dela.</TextoPainel>
            {refeicoes.isLoading ? <ActivityIndicator color={palette.primaryPressed} /> : refeicoes.data?.length
              ? refeicoes.data.map((refeicao) => <View key={refeicao.id} style={[styles.itemGerenciar, { borderColor: palette.border }]}>
                <View style={styles.itemGerenciarTexto}>
                  <Text style={[styles.nomeSugestao, { color: palette.textPrimary }]}>{refeicao.nome}</Text>
                  <Text style={[styles.detalheSugestao, { color: palette.textSecondary }]}>{refeicao.horario || 'Sem horário'} · {refeicao.alimentos.length} alimento(s)</Text>
                </View>
                <View style={styles.acoesGerenciar}>
                  <BotaoAcaoDieta label="Editar" onPress={() => abrirEdicaoRefeicao(refeicao)} />
                  <BotaoAcaoDieta label="Remover" destructive onPress={() => confirmarRemocaoRefeicao(refeicao)} />
                </View>
              </View>)
              : <TextoPainel>Não há refeições cadastradas para esta data.</TextoPainel>}
            <AuthButton label="+ Criar refeição" secondary onPress={() => { setPainelDieta(null); abrirNovaRefeicao(); }} />
          </> : null}

          {painelDieta === 'editar-refeicao' ? <>
            <AuthField label="Nome da refeição" value={nomeRefeicaoEdicao} onChangeText={setNomeRefeicaoEdicao} maxLength={100} />
            <AuthField label="Horário (opcional)" value={horarioRefeicaoEdicao} onChangeText={(valor) => setHorarioRefeicaoEdicao(formatarHorario(valor))} placeholder="08:00" keyboardType="numbers-and-punctuation" maxLength={5} />
            <AuthButton label="Salvar alterações" disabled={processandoAcao} busy={processandoAcao} onPress={() => { void salvarEdicaoRefeicao(); }} />
            <AuthButton label="Voltar" secondary disabled={processandoAcao} onPress={() => setPainelDieta('gerenciar')} />
          </> : null}

          {painelDieta === 'editar-alimento' ? <>
            <AuthField label="Nome" value={rascunhoAlimento.nome} onChangeText={(nome) => setRascunhoAlimento((atual) => ({ ...atual, nome }))} maxLength={100} />
            <AuthField label="Quantidade / porção" value={rascunhoAlimento.quantidade} onChangeText={(quantidade) => setRascunhoAlimento((atual) => ({ ...atual, quantidade }))} placeholder="Ex.: 150g ou 1 unidade" maxLength={80} />
            <AuthField label="Proteínas (g)" value={rascunhoAlimento.proteinas} onChangeText={(proteinas) => setRascunhoAlimento((atual) => ({ ...atual, proteinas }))} keyboardType="decimal-pad" />
            <AuthField label="Carboidratos (g)" value={rascunhoAlimento.carboidratos} onChangeText={(carboidratos) => setRascunhoAlimento((atual) => ({ ...atual, carboidratos }))} keyboardType="decimal-pad" />
            <AuthField label="Gorduras (g)" value={rascunhoAlimento.gorduras} onChangeText={(gorduras) => setRascunhoAlimento((atual) => ({ ...atual, gorduras }))} keyboardType="decimal-pad" />
            <TextoPainel>Kcal estimadas pelos macros: {(() => {
              const p = numeroDigitado(rascunhoAlimento.proteinas); const c = numeroDigitado(rascunhoAlimento.carboidratos); const g = numeroDigitado(rascunhoAlimento.gorduras);
              return p === null || c === null || g === null ? '—' : Math.round(p * 4 + c * 4 + g * 9);
            })()}</TextoPainel>
            <AuthButton label="Salvar alimento" disabled={processandoAcao} busy={processandoAcao} onPress={() => { void salvarEdicaoAlimento(); }} />
          </> : null}

          {painelDieta === 'transferir-alimento' ? <>
            {alimentoSelecionado ? <AuthMessage>{alimentoSelecionado.alimento.nome} · {alimentoSelecionado.alimento.quantidade}. Escolha outra refeição da mesma data.</AuthMessage> : null}
            {refeicoes.data?.filter((item) => item.id !== alimentoSelecionado?.refeicao.id).map((destino) => <AuthButton
              key={destino.id} label={`${destino.nome}${destino.horario ? ` · ${destino.horario}` : ''}`}
              disabled={processandoAcao} busy={processandoAcao} onPress={() => { void transferirAlimento(destino); }} />)}
            {!refeicoes.isLoading && (refeicoes.data ?? []).filter((item) => item.id !== alimentoSelecionado?.refeicao.id).length === 0
              ? <><AuthMessage>Crie outra refeição nesta data para escolher o destino.</AuthMessage>
                <AuthButton label="+ Criar refeição de destino" secondary onPress={() => { setPainelDieta(null); abrirNovaRefeicao(); }} /></> : null}
            {mensagemAcao ? <AuthMessage alert>{mensagemAcao}</AuthMessage> : null}
          </> : null}

          {painelDieta === 'repetir' ? <>
            <TextoPainel>Escolha se deseja copiar as refeições desta data ou o padrão salvo neste aparelho. Os alimentos e horários serão mantidos.</TextoPainel>
            <View style={styles.escolhasFonte}>
              <BotaoAcaoDieta label="Usar este dia" selected={fonteRepeticao === 'dia'} onPress={() => setFonteRepeticao('dia')} />
              {modeloPadrao ? <BotaoAcaoDieta label="Usar padrão salvo" selected={fonteRepeticao === 'padrao'} onPress={() => setFonteRepeticao('padrao')} /> : null}
            </View>
            <TextoPainel>Data de destino</TextoPainel>
            <CalendarioSemanal dataSelecionada={dataDestino} aoSelecionar={setDataDestino} />
            {mensagemAcao ? <AuthMessage alert>{mensagemAcao}</AuthMessage> : null}
            <AuthButton label="Repetir refeições na data selecionada" disabled={processandoAcao || refeicoes.isLoading} busy={processandoAcao} onPress={() => { void repetirRefeicoes(); }} />
          </> : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  </PainelMobile>;
}

function BotaoAcaoDieta({ label, onPress, disabled = false, destructive = false, selected = false, icone }: {
  label: string; onPress: () => void; disabled?: boolean; destructive?: boolean; selected?: boolean; icone?: React.ReactNode;
}) {
  const { palette } = useTheme();
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled, selected }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.botaoAcaoDieta, { borderColor: destructive ? semanticColors.danger : palette.border,
      backgroundColor: selected ? palette.primary : palette.surface, opacity: disabled ? 0.55 : pressed ? 0.72 : 1 }]}>
    {icone}<Text style={[styles.textoAcaoDieta, { color: destructive ? semanticColors.danger : selected ? palette.primaryContent : palette.textPrimary }]}>{label}</Text>
  </Pressable>;
}

function formatarQuantidadeGramas(alimentos: readonly AlimentoDia[]): string | null {
  if (alimentos.length === 0) return null;

  const quantidades = alimentos.map(({ quantidade }) => quantidade.trim().match(/^(\d+(?:[.,]\d+)?)\s*(?:g|gramas?)$/i));
  if (quantidades.some((quantidade) => !quantidade)) return null;

  const total = quantidades.reduce((soma, quantidade) => soma + Number(quantidade?.[1]?.replace(',', '.') ?? 0), 0);
  return `${total.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} g`;
}

function CartaoRefeicao({ refeicao, palette, busy, onConcluir, onAdicionar, onEditarAlimento, onCopiarAlimento, onMoverAlimento, onRemoverAlimento: aoRemoverAlimento }: {
  refeicao: RefeicaoDia; palette: ReturnType<typeof useTheme>['palette']; busy: boolean; onConcluir: () => void; onAdicionar: () => void;
  onEditarAlimento: (alimento: AlimentoDia) => void; onCopiarAlimento: (alimento: AlimentoDia) => void;
  onMoverAlimento: (alimento: AlimentoDia) => void; onRemoverAlimento: (alimento: AlimentoDia) => void;
}) {
  const [expandida, setExpandida] = useState(false);
  const feita = refeicao.status.toUpperCase().includes('CONCLUID');
  const macros = refeicao.alimentos.reduce((totais, alimento) => ({
    proteinas: totais.proteinas + alimento.proteinas,
    carboidratos: totais.carboidratos + alimento.carboidratos,
    gorduras: totais.gorduras + alimento.gorduras,
  }), { proteinas: 0, carboidratos: 0, gorduras: 0 });
  const quantidade = formatarQuantidadeGramas(refeicao.alimentos);
  const descricaoRefeicao = `${refeicao.nome}, ${quantidade ? `${quantidade} · ` : `${refeicao.alimentos.length} alimentos · `}${refeicao.totalCalorias} kcal`;

  return <View style={[styles.refeicao, { borderColor: palette.border }]}>
    <View style={styles.refeicaoCabecalho}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${expandida ? 'Recolher' : 'Expandir'} ${descricaoRefeicao}`}
        accessibilityState={{ expanded: expandida }} onPress={() => setExpandida((atual) => !atual)} style={styles.resumoRefeicao}>
        <View style={styles.refeicaoTitulo}>
          <View style={styles.refeicaoNomeLinha}><Utensils size={16} color={palette.primary} /><Text numberOfLines={2} style={[styles.nomeRefeicao, styles.nomeRefeicaoFlex, { color: palette.textPrimary }]}>{refeicao.nome}</Text></View>
          <Text style={[styles.caloriaRefeicao, { color: palette.textSecondary }]}>
            {quantidade ? `${quantidade} · ` : ''}{refeicao.totalCalorias} kcal
          </Text>
        </View>
        {refeicao.horario ? <View style={styles.horarioRefeicao}><Clock3 size={13} color={palette.textSecondary} /><Text style={[styles.caloriaRefeicao, { color: palette.textSecondary }]}>{refeicao.horario}</Text></View> : null}
        <View style={styles.macrosRefeicao}>
          <Text style={[styles.macroRefeicao, { color: palette.textSecondary }]}>Carb. <Text style={{ color: palette.primaryPressed }}>{macros.carboidratos.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} g</Text></Text>
          <Text style={[styles.macroRefeicao, { color: palette.textSecondary }]}>Prot. <Text style={{ color: palette.primaryPressed }}>{macros.proteinas.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} g</Text></Text>
          <Text style={[styles.macroRefeicao, { color: palette.textSecondary }]}>Gord. <Text style={{ color: palette.primaryPressed }}>{macros.gorduras.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} g</Text></Text>
        </View>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={`Adicionar alimento em ${refeicao.nome}`} disabled={busy} onPress={onAdicionar}
        style={({ pressed }) => [styles.botaoAdicionarRefeicao, { backgroundColor: palette.primary, opacity: busy ? 0.55 : pressed ? 0.72 : 1 }]}>
        <Plus size={21} color={palette.primaryContent} />
      </Pressable>
    </View>
    {expandida ? <>
      {refeicao.alimentos.length ? refeicao.alimentos.map((alimento) => <LinhaAlimento key={alimento.id} alimento={alimento} palette={palette} disabled={busy}
        onEditar={() => onEditarAlimento(alimento)} onMover={() => onMoverAlimento(alimento)}
        onCopiar={() => onCopiarAlimento(alimento)} onRemover={() => aoRemoverAlimento(alimento)} />)
        : <Text style={[styles.alimento, { color: palette.textSecondary }]}>Nenhum alimento registrado nesta refeição.</Text>}
      {!feita ? <AuthButton label="Marcar como consumida" secondary disabled={busy} onPress={onConcluir} /> : <View style={styles.concluidaLinha}><CheckCircle2 size={17} color={semanticColors.success} /><Text style={[styles.concluida, { color: semanticColors.success }]}>Consumida</Text></View>}
    </> : null}
  </View>;
}

function LinhaAlimento({ alimento, palette, disabled, onEditar, onMover, onCopiar, onRemover }: {
  alimento: AlimentoDia; palette: ReturnType<typeof useTheme>['palette']; disabled: boolean;
  onEditar: () => void; onMover: () => void; onCopiar: () => void; onRemover: () => void;
}) {
  const [aberto, setAberto] = useState(false);
  return <View style={[styles.linhaAlimento, { borderColor: palette.border }]}>
    <View style={styles.linhaAlimentoConteudo}>
      <Text style={[styles.alimento, styles.textoAlimento, { color: palette.textSecondary }]}>{alimento.nome} · {alimento.quantidade} · {alimento.calorias} kcal</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`Ações para ${alimento.nome}`} accessibilityState={{ expanded: aberto }} disabled={disabled}
        onPress={() => setAberto((atual) => !atual)} style={styles.botaoOpcoesAlimento}>
        <Text style={[styles.textoOpcoes, { color: palette.primaryPressed }]}>{aberto ? 'Fechar' : 'Ações'}</Text>
      </Pressable>
    </View>
    {aberto ? <View style={styles.acoesAlimento}>
      <BotaoAcaoDieta label="Editar" icone={<Pencil size={15} color={palette.primary} />} disabled={disabled} onPress={() => { setAberto(false); onEditar(); }} />
      <BotaoAcaoDieta label="Mover" icone={<ArrowRightLeft size={15} color={palette.primary} />} disabled={disabled} onPress={() => { setAberto(false); onMover(); }} />
      <BotaoAcaoDieta label="Copiar" icone={<Copy size={15} color={palette.primary} />} disabled={disabled} onPress={() => { setAberto(false); onCopiar(); }} />
      <BotaoAcaoDieta label="Remover" icone={<Trash2 size={15} color={semanticColors.danger} />} destructive disabled={disabled} onPress={() => { setAberto(false); onRemover(); }} />
    </View> : null}
  </View>;
}

const styles = StyleSheet.create({
  cabecalhoPagina: { paddingVertical: spacing.xs }, tituloComMeta: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm }, textoCabecalhoPagina: { flex: 1, minWidth: 0, gap: spacing.xs }, tituloPagina: { fontSize: 22, lineHeight: 28, fontWeight: '800' },
  descricaoPagina: { fontSize: 13, lineHeight: 18 }, botaoDefinirMeta: { minHeight: 42, flexShrink: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, paddingHorizontal: spacing.sm, borderRadius: 12 }, textoDefinirMeta: { fontSize: 12, fontWeight: '700' },
  cartaoMeta: { width: '100%', borderWidth: 1, borderRadius: 15, padding: spacing.md, gap: spacing.xs, elevation: 1 }, cabecalhoMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, tituloMeta: { fontSize: 16, fontWeight: '700' },
  anelMetaCentral: { alignItems: 'center', justifyContent: 'center' }, resumoMetaRodape: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xxl }, itemMetaRodape: { alignItems: 'center', gap: 2 },
  metaResumo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md }, metaInformacoes: { flex: 1, gap: spacing.xs },
  botaoEditarMeta: { alignSelf: 'flex-start', minHeight: 32, paddingHorizontal: spacing.md, borderRadius: 18, justifyContent: 'center' }, textoEditarMeta: { fontSize: 12, fontWeight: '700' },
  labelMeta: { fontSize: 11 }, valorMeta: { fontSize: 15, fontWeight: '800' }, anelMeta: { width: 110, height: 110, alignItems: 'center', justifyContent: 'center' }, centroAnel: { position: 'absolute', alignItems: 'center', justifyContent: 'center' }, valorAnel: { fontSize: 19, fontWeight: '800' }, labelAnel: { fontSize: 11, fontWeight: '600' },
  gradeMacros: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }, cartaoMacro: { width: '48%', flexGrow: 1, minHeight: 88, borderWidth: 1, borderRadius: 14, padding: spacing.sm, gap: spacing.xs, elevation: 1 }, cabecalhoMacro: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs }, iconeMacro: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  valorMacro: { fontSize: 15, fontWeight: '800' }, unidadeMacro: { fontSize: 11, fontWeight: '500' }, linhaProgressoMacro: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs }, trilhoMacro: { flex: 1, height: 6, borderRadius: 7, overflow: 'hidden' }, progressoMacro: { height: '100%', borderRadius: 7 }, percentualMacro: { minWidth: 23, fontSize: 10, textAlign: 'right' },
  cartaoResumo: { width: '100%', borderWidth: 1, borderRadius: 15, padding: spacing.md, gap: spacing.md }, tituloResumo: { fontSize: 15, fontWeight: '700' }, linhaResumoMacros: { flexDirection: 'row', gap: spacing.sm }, itemResumoMacro: { flex: 1, minWidth: 0, gap: spacing.sm }, rotuloResumoMacro: { fontSize: 11, fontWeight: '600' }, trilhoResumo: { height: 6, borderRadius: 6, overflow: 'hidden' }, progressoResumo: { height: '100%', borderRadius: 6 },
  cartaoAgua: { width: '100%', borderWidth: 1, borderRadius: 15, padding: spacing.md, gap: spacing.md, elevation: 0 },
  cabecalhoAgua: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm }, iconeTituloAgua: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' }, tituloAgua: { fontSize: 18, fontWeight: '700' },
  aguaResumo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, aguaDetalhe: { gap: spacing.xs }, valorAgua: { fontSize: 24, fontWeight: '800' }, anelAgua: { width: 54, height: 54, borderWidth: 5, borderRadius: 27, alignItems: 'center', justifyContent: 'center' }, percentualAgua: { fontSize: 12, fontWeight: '800' },
  textoAgua: { fontSize: 13, fontWeight: '700' }, detalheAgua: { fontSize: 12 },
  botaoAdicionarAguaManual: { minHeight: 44, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, paddingHorizontal: spacing.md, borderRadius: 13, borderWidth: 1 },
  accordion: { borderWidth: 1, borderRadius: 15, padding: spacing.md, gap: spacing.md }, accordionCabecalho: { minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm }, accordionTituloArea: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm }, accordionTitulo: { fontSize: 14, fontWeight: '700' }, textoBuscaFoto: { flex: 1, minWidth: 0, gap: 2 }, iconeBuscaFoto: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' }, accordionConteudo: { gap: spacing.md }, destinosBusca: { gap: spacing.xs },
  botaoFotoLucide: { minHeight: 50, flex: 1, minWidth: 140, borderWidth: 1, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, paddingHorizontal: spacing.sm }, textoBotaoFoto: { fontSize: 13, fontWeight: '700' }, camposFoto: { flexDirection: 'row', gap: spacing.sm }, campoFoto: { flex: 1, minWidth: 0 },
  rotulo: { fontSize: 14, fontWeight: '600' },
  acoesAgua: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }, botaoAgua: { minHeight: 42, minWidth: 82, flex: 1, borderWidth: 1, borderRadius: 999, paddingHorizontal: spacing.sm, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs },
  acoesDieta: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  botaoAcaoDieta: { borderWidth: 1, borderRadius: 12, minHeight: 44, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, flexGrow: 1, flexBasis: '44%', alignItems: 'center', justifyContent: 'center' },
  textoAcaoDieta: { fontSize: 13, fontWeight: '700', textAlign: 'center' },
  escolhasFonte: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  itemGerenciar: { borderWidth: 1, borderRadius: 14, padding: spacing.md, gap: spacing.sm },
  itemGerenciarTexto: { gap: spacing.xs }, acoesGerenciar: { flexDirection: 'row', gap: spacing.sm },
  linhaAlimento: { borderWidth: 1, borderRadius: 12, padding: spacing.sm, gap: spacing.sm },
  linhaAlimentoConteudo: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  textoAlimento: { flex: 1 }, botaoOpcoesAlimento: { minWidth: 56, minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  textoOpcoes: { fontSize: 13, fontWeight: '700' }, acoesAlimento: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  refeicao: { borderWidth: 1, borderRadius: 14, padding: spacing.md, gap: spacing.sm },
  refeicaoCabecalho: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm }, resumoRefeicao: { flex: 1, minHeight: 48, justifyContent: 'center', gap: spacing.xs },
  refeicaoTitulo: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: spacing.xs }, refeicaoNomeLinha: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: spacing.xs }, nomeRefeicaoFlex: { flex: 1, minWidth: 0 }, horarioRefeicao: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  macrosRefeicao: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: spacing.xs }, macroRefeicao: { fontSize: 12, fontWeight: '600' },
  botaoAdicionarRefeicao: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' }, maisRefeicao: { fontSize: 28, lineHeight: 32, fontWeight: '500' },
  nomeRefeicao: { fontSize: 16, fontWeight: '700' }, caloriaRefeicao: { fontSize: 13, alignSelf: 'center' }, alimento: { fontSize: 14 }, concluida: { fontWeight: '600' }, concluidaLinha: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  modalFundo: { flex: 1 }, modalConteudo: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxxl }, modalCabecalho: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  modalTitulo: { flex: 1, fontSize: 22, fontWeight: '700' }, fechar: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  horariosRefeicao: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }, opcaoHorario: { minHeight: 54, minWidth: '47%', flexGrow: 1, borderWidth: 1, borderRadius: 12, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, justifyContent: 'center' }, labelOpcaoHorario: { fontSize: 12, fontWeight: '700' }, horarioOpcaoHorario: { fontSize: 12 },
  sugestao: { borderWidth: 1, borderRadius: 14, padding: spacing.md, gap: spacing.sm }, nomeSugestao: { fontSize: 16, fontWeight: '700' }, detalheSugestao: { lineHeight: 20 },
  analiseFoto: { borderWidth: 1, borderRadius: 14, padding: spacing.md, gap: spacing.md },
  acoesFoto: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }, botaoFoto: { flexGrow: 1, flexBasis: '46%', minWidth: 150 },
  previaFotoPrato: { width: '100%', height: 190, borderRadius: 14 }, carregandoFoto: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 44 },
  cabecalhoRascunhoFoto: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  tituloRascunhoFoto: { flex: 1 }, removerRascunhoFoto: { minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.sm },
  destinosFoto: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }, destinoFoto: { flexGrow: 1, flexBasis: '46%', minWidth: 135 },
});
