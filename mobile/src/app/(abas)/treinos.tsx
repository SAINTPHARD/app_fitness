import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, Vibration, View } from 'react-native';
import { Check, ChevronDown, ChevronUp, Dumbbell, Save, Trash2 } from 'lucide-react-native';
import { AuthButton, AuthField, AuthMessage } from '../../components/auth/AuthScreen';
import { CartaoMobile, PainelMobile, TextoPainel } from '../../components/dashboard/PainelMobile';
import { useTheme } from '../../contexts/ThemeContext';
import { useCurrentUser } from '../../hooks/useCurrentUser';
import { adicionarExercicioFicha, atualizarSerie, atualizarStatusSessao, buscarCatalogoExercicios, buscarSessaoHoje, buscarTreinos, buscarUltimaExecucao, concluirSerie, criarFichaTreino, dataLocalISO, excluirExercicioFicha, excluirSerie, iniciarSessao, registrarSerie, sessaoQueryKey, treinosQueryKey, type ExercicioCatalogo, type ExercicioPlano, type SerieExecucao, type TreinoDia } from '../../services/fitness';
import { spacing } from '../../theme/tokens';

const dias = [
  { id: 'segunda', curto: 'Seg', titulo: 'Segunda-feira' }, { id: 'terca', curto: 'Ter', titulo: 'Terça-feira' },
  { id: 'quarta', curto: 'Qua', titulo: 'Quarta-feira' }, { id: 'quinta', curto: 'Qui', titulo: 'Quinta-feira' },
  { id: 'sexta', curto: 'Sex', titulo: 'Sexta-feira' }, { id: 'sabado', curto: 'Sáb', titulo: 'Sábado' },
  { id: 'domingo', curto: 'Dom', titulo: 'Domingo' },
];
const idDiaHoje = dias[(new Date().getDay() + 6) % 7]?.id ?? 'segunda';
const rotuloStatus: Record<string, string> = { PENDENTE: 'Pendente', EM_ANDAMENTO: 'Em andamento', PAUSADO: 'Pausado', CONCLUIDO: 'Concluído' };
const gruposMusculares = [
  { id: 'chest', nome: 'Peitoral' }, { id: 'back', nome: 'Costas' }, { id: 'legs', nome: 'Pernas' },
  { id: 'biceps', nome: 'Bíceps' }, { id: 'triceps', nome: 'Tríceps' }, { id: 'shoulders', nome: 'Ombros' }, { id: 'core', nome: 'Abdômen' },
];
const filtrosEquipamento = [
  { id: 'all', label: 'Todos' }, { id: 'barbell', label: 'Barra' }, { id: 'dumbbell', label: 'Halteres' },
  { id: 'machine', label: 'Máquina' }, { id: 'cable', label: 'Cabo' }, { id: 'body_only', label: 'Corpo' },
];
const filtrosNivel = [
  { id: 'all', label: 'Todos' }, { id: 'beginner', label: 'Iniciante' }, { id: 'intermediate', label: 'Intermediário' }, { id: 'advanced', label: 'Avançado' },
];

function normalizarDiaSemana(valor: string): string {
  const dia = valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR')
    .replace(/(?:[-_\s]?feira)$/u, '').replace(/[-_\s]/g, '');
  const aliases: Record<string, string> = {
    seg: 'segunda', monday: 'segunda', mon: 'segunda', segunda: 'segunda',
    ter: 'terca', tuesday: 'terca', tue: 'terca', tues: 'terca', terca: 'terca',
    qua: 'quarta', wednesday: 'quarta', wed: 'quarta', quarta: 'quarta',
    qui: 'quinta', thursday: 'quinta', thu: 'quinta', thur: 'quinta', quinta: 'quinta',
    sex: 'sexta', friday: 'sexta', fri: 'sexta', sexta: 'sexta',
    sab: 'sabado', saturday: 'sabado', sat: 'sabado', sabado: 'sabado',
    dom: 'domingo', sunday: 'domingo', sun: 'domingo', domingo: 'domingo',
  };
  return aliases[dia] ?? dia;
}

function encontrarTreinoDoDia(treinos: readonly TreinoDia[] | undefined, dia: string): TreinoDia | null {
  return treinos?.find((item) => normalizarDiaSemana(item.diaSemana) === dia) ?? null;
}

function correspondeEquipamento(valor: string, filtro: string): boolean {
  if (filtro === 'all') return true;
  const equipamentos = valor.split(/[,;]+/).map(normalizarEnumCatalogo);
  if (filtro === 'body_only') return equipamentos.some((item) => ['body_only', 'bodyweight', 'no_equipment'].includes(item));
  const filtroNormalizado = normalizarEnumCatalogo(filtro);
  return equipamentos.some((item) => item === filtroNormalizado || item.includes(filtroNormalizado));
}

function correspondeDificuldade(valor: string, filtro: string): boolean {
  if (filtro === 'all') return true;
  const dificuldade = normalizarEnumCatalogo(valor);
  return filtro === 'advanced' ? dificuldade === 'advanced' || dificuldade === 'expert' : dificuldade === normalizarEnumCatalogo(filtro);
}

export default function Treinos() {
  const { palette } = useTheme();
  const { width: larguraJanela } = useWindowDimensions();
  const larguraConteudo = Math.min(larguraJanela, 640) - spacing.base * 2 - spacing.lg * 2;
  const larguraCardDia = Math.max(104, Math.floor((larguraConteudo - spacing.sm * 2) / 2.25));
  const usuario = useCurrentUser();
  const cache = useQueryClient();
  const [diaSelecionado, setDiaSelecionado] = useState(idDiaHoje);
  const [cargas, setCargas] = useState<Record<number, string>>({});
  const [repeticoes, setRepeticoes] = useState<Record<number, string>>({});
  const [catalogoAberto, setCatalogoAberto] = useState(false);
  const [grupoMuscular, setGrupoMuscular] = useState('chest');
  const [grupoAberto, setGrupoAberto] = useState(false);
  const [equipamentoAberto, setEquipamentoAberto] = useState(false);
  const [nivelAberto, setNivelAberto] = useState(false);
  const [seriesPadrao, setSeriesPadrao] = useState('3');
  const [repeticoesPadrao, setRepeticoesPadrao] = useState('10');
  const [buscaCatalogo, setBuscaCatalogo] = useState('');
  const [buscaCatalogoEnviada, setBuscaCatalogoEnviada] = useState('');
  const [equipamentoFiltro, setEquipamentoFiltro] = useState('all');
  const [nivelFiltro, setNivelFiltro] = useState('all');
  const [exercicioAberto, setExercicioAberto] = useState<Record<number, boolean>>({});
  const [duracaoDescanso, setDuracaoDescanso] = useState(90);
  const [descansoRestante, setDescansoRestante] = useState(0);
  const [descansoAtivo, setDescansoAtivo] = useState(false);
  const [tempoSessao, setTempoSessao] = useState(0);
  const idSessaoCronometro = useRef<number | null>(null);
  const [modalNovaFicha, setModalNovaFicha] = useState(false);
  const [nomeNovaFicha, setNomeNovaFicha] = useState('');
  const treinos = useQuery({ queryKey: treinosQueryKey, queryFn: buscarTreinos });
  const treino = useMemo(() => encontrarTreinoDoDia(treinos.data, diaSelecionado), [treinos.data, diaSelecionado]);
  const fichaEhDescanso = Boolean(treino && `${treino.nomeTreino} ${treino.tipoTreino ?? ''}`.toLocaleLowerCase('pt-BR').includes('descanso'));
  const data = dataLocalISO();
  const sessao = useQuery({ queryKey: treino ? sessaoQueryKey(treino.id, data) : ['fitness', 'sessao', 'sem-treino'], queryFn: () => buscarSessaoHoje(treino!.id), enabled: Boolean(treino && diaSelecionado === idDiaHoje) });
  const catalogo = useQuery({
    queryKey: ['fitness', 'catalogo-exercicios', grupoMuscular, buscaCatalogoEnviada, equipamentoFiltro, nivelFiltro],
    queryFn: () => buscarCatalogoExercicios(grupoMuscular, {
      name: buscaCatalogoEnviada || undefined,
      equipment: equipamentoFiltro === 'all' || equipamentoFiltro === 'body_only' ? undefined : equipamentoFiltro,
      difficulty: nivelFiltro === 'all' ? undefined : nivelFiltro === 'advanced' ? 'expert' : nivelFiltro,
    }),
    enabled: catalogoAberto,
  });
  const enviarBuscaCatalogo = () => {
    const termo = buscaCatalogo.trim();
    if (termo === buscaCatalogoEnviada) void catalogo.refetch();
    else setBuscaCatalogoEnviada(termo);
  };
  const refresh = async () => {
    await Promise.all([cache.invalidateQueries({ queryKey: treinosQueryKey }), cache.invalidateQueries({ queryKey: ['fitness', 'sessao'] })]);
  };
  const comecar = useMutation({ mutationFn: () => iniciarSessao(treino!.id, data), onSuccess: refresh });
  const acaoSessao = useMutation({ mutationFn: (action: 'pausar' | 'retomar' | 'concluir') => atualizarStatusSessao(sessao.data!.id, action), onSuccess: refresh });
  const criarSerie = useMutation({ mutationFn: ({ exercise, carga, reps }: { exercise: ExercicioPlano; carga: number | null; reps: number }) => registrarSerie(sessao.data!.id, exercise.id, carga, reps), onSuccess: refresh });
  const finalizarSerie = useMutation({ mutationFn: async ({ serie, carga, reps }: { serie: SerieExecucao; carga: number | null; reps: number }) => {
    await atualizarSerie(serie.id, serie.exercicioId, carga, reps, serie.tipo);
    await concluirSerie(serie.id);
  }, onSuccess: async () => {
    await refresh(); setDescansoRestante(duracaoDescanso); setDescansoAtivo(true);
  } });
  const criarFicha = useMutation({ mutationFn: () => criarFichaTreino(nomeNovaFicha.trim(), diaSelecionado), onSuccess: async (novaFicha) => {
    cache.setQueryData(treinosQueryKey, (atual: typeof treinos.data) => [...(atual ?? []).filter((item) => item.id !== novaFicha.id), novaFicha]);
    setModalNovaFicha(false); setNomeNovaFicha(''); setCatalogoAberto(true);
    await cache.invalidateQueries({ queryKey: treinosQueryKey });
  } });
  const adicionarExercicio = useMutation({ mutationFn: ({ exercicio, series, reps }: { exercicio: ExercicioCatalogo; series: number; reps: number }) => adicionarExercicioFicha(treino!.id, exercicio, series, reps), onSuccess: refresh });
  const salvarSerieEditada = useMutation({ mutationFn: ({ serie, carga, reps }: { serie: SerieExecucao; carga: number | null; reps: number }) => atualizarSerie(serie.id, serie.exercicioId, carga, reps, serie.tipo), onSuccess: refresh });
  const excluirSerieSalva = useMutation({ mutationFn: ({ id, confirmar }: { id: number; confirmar: boolean }) => excluirSerie(id, confirmar), onSuccess: refresh });
  const excluirExercicioSalvo = useMutation({ mutationFn: excluirExercicioFicha, onSuccess: refresh });
  const exercicios = treino?.exercicios ?? [];
  const ultimasExecucoes = useQueries({ queries: exercicios.map((exercicio) => ({
    queryKey: ['fitness', 'ultima-execucao', exercicio.id],
    queryFn: () => buscarUltimaExecucao(exercicio.id),
    staleTime: 5 * 60 * 1000,
  })) });
  const series = sessao.data?.series ?? [];
  const diaAtual = diaSelecionado === idDiaHoje;
  const status = sessao.data?.status ?? 'PENDENTE';
  const podeRemoverExercicio = diaAtual && status !== 'CONCLUIDO';
  const sessaoId = sessao.data?.id;
  const statusSessao = sessao.data?.status;
  const inicioSessao = sessao.data?.horarioInicio;
  const podeRegistrar = diaAtual && status === 'EM_ANDAMENTO';
  const nomesExercicios = new Set(exercicios.map((exercicio) => exercicio.nome.trim().toLocaleLowerCase('pt-BR')));
  const exerciciosConcluidos = exercicios.filter((exercicio) => {
    const planejadas = Math.max(1, exercicio.series ?? 1);
    return series.filter((item) => item.exercicioId === exercicio.id && item.status === 'CONCLUIDA').length >= planejadas;
  }).length;
  const catalogoFiltrado = useMemo(() => (catalogo.data ?? []).filter((item) =>
    (!buscaCatalogo.trim() || item.name.toLocaleLowerCase('pt-BR').includes(buscaCatalogo.trim().toLocaleLowerCase('pt-BR'))) &&
    correspondeEquipamento(item.equipment, equipamentoFiltro) &&
    correspondeDificuldade(item.difficulty, nivelFiltro)), [catalogo.data, buscaCatalogo, equipamentoFiltro, nivelFiltro]);

  useEffect(() => {
    if (!sessaoId) return;
    if (idSessaoCronometro.current !== sessaoId) {
      idSessaoCronometro.current = sessaoId;
      const inicio = inicioSessao ? Date.parse(inicioSessao) : Date.now();
      setTempoSessao(Number.isFinite(inicio) ? Math.max(0, Math.floor((Date.now() - inicio) / 1000)) : 0);
    }
    if (statusSessao !== 'EM_ANDAMENTO') return;
    const timer = setInterval(() => setTempoSessao((valor) => valor + 1), 1000);
    return () => clearInterval(timer);
  }, [sessaoId, statusSessao, inicioSessao]);

  useEffect(() => {
    if (!descansoAtivo || descansoRestante <= 0) return;
    const timer = setTimeout(() => {
      const proximo = Math.max(0, descansoRestante - 1);
      setDescansoRestante(proximo);
      if (proximo === 0) {
        setDescansoAtivo(false);
        Vibration.vibrate([0, 250, 120, 250]);
      }
    }, 1000);
    return () => clearTimeout(timer);
  }, [descansoAtivo, descansoRestante]);

  function salvarSerie(exercicio: ExercicioPlano) {
    const ultima = ultimasExecucoes[exercicios.findIndex((item) => item.id === exercicio.id)]?.data;
    const repsRaw = repeticoes[exercicio.id] ?? (ultima?.ultimasRepeticoes ? String(ultima.ultimasRepeticoes) : exercicio.repeticoes ? String(exercicio.repeticoes) : '');
    const reps = Number(repsRaw);
    const cargaRaw = (cargas[exercicio.id] ?? (ultima?.ultimaCarga !== null && ultima?.ultimaCarga !== undefined ? String(ultima.ultimaCarga) : '')).trim().replace(',', '.');
    const carga = cargaRaw ? Number(cargaRaw) : null;
    if (!Number.isInteger(reps) || reps < 1 || (carga !== null && (!Number.isFinite(carga) || carga < 0))) return;
    criarSerie.mutate({ exercise: exercicio, reps, carga });
  }

  function incluirExercicio(exercicio: ExercicioCatalogo) {
    const series = Number(seriesPadrao);
    const reps = Number(repeticoesPadrao);
    if (!Number.isInteger(series) || series < 1 || series > 20 || !Number.isInteger(reps) || reps < 1 || reps > 100) return;
    adicionarExercicio.mutate({ exercicio, series, reps });
  }

  function mostrarRemocaoExercicio(exercicio: ExercicioPlano, possuiHistorico: boolean) {
    Alert.alert('Remover exercício da ficha?', possuiHistorico
      ? 'As séries já registradas serão preservadas no histórico, mas deixarão de aparecer nesta ficha.'
      : 'O exercício será removido desta ficha.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Remover', style: 'destructive', onPress: () => excluirExercicioSalvo.mutate(exercicio.id) },
    ]);
  }

  function mostrarRemocaoSerie(serie: SerieExecucao) {
    const concluida = serie.status === 'CONCLUIDA';
    Alert.alert(concluida ? 'Excluir série concluída?' : 'Excluir série?', concluida
      ? 'Esta série já foi concluída. Confirme para removê-la do histórico desta sessão.'
      : 'A série pendente será removida desta sessão.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Excluir', style: 'destructive', onPress: () => excluirSerieSalva.mutate({ id: serie.id, confirmar: concluida }) },
    ]);
  }

  function formatarTempo(total: number) {
    const minutos = Math.floor(total / 60).toString().padStart(2, '0');
    const segundos = (total % 60).toString().padStart(2, '0');
    return `${minutos}:${segundos}`;
  }

  function confirmarEncerramento() {
    Alert.alert('Encerrar treino?', 'Você poderá consultar o resumo, mas esta sessão será marcada como concluída.', [
      { text: 'Voltar ao treino', style: 'cancel' },
      { text: 'Encerrar', style: 'destructive', onPress: () => acaoSessao.mutate('concluir') },
    ]);
  }

  return <PainelMobile>
    <View style={styles.cabecalhoPagina}>
      {usuario.data?.metricas?.objetivo ? <View style={[styles.badgeObjetivo, { backgroundColor: '#ccfbf1' }]}>
        <Text style={[styles.badgeObjetivoTexto, { color: palette.primary }]}>{usuario.data.metricas.objetivo === 'HIPERTROFIA' ? 'GESTÃO DE HIPERTROFIA' : `OBJETIVO · ${usuario.data.metricas.objetivo === 'EMAGRECER' ? 'EMAGRECIMENTO' : 'MANUTENÇÃO'}`}</Text>
      </View> : null}
      <Text accessibilityRole="header" style={[styles.tituloPagina, { color: palette.textPrimary }]}>Ficha de Treino Semanal</Text>
      <AuthButton label={treino ? '+ Adicionar exercício ao dia' : 'Criar ficha e adicionar exercícios'} onPress={() => {
        if (treino) setCatalogoAberto(true);
        else { setNomeNovaFicha(dias.find((dia) => dia.id === diaSelecionado)?.titulo ?? 'Meu treino'); setModalNovaFicha(true); }
      }} />
    </View>

    <View style={styles.carrosselDias}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dias}>
        {dias.map((dia) => {
          const ativo = dia.id === diaSelecionado;
          const fichaDia = encontrarTreinoDoDia(treinos.data, dia.id);
          return <Pressable key={dia.id} accessibilityRole="button" accessibilityState={{ selected: ativo }} onPress={() => setDiaSelecionado(dia.id)}
            style={[styles.dia, { width: larguraCardDia, backgroundColor: ativo ? palette.primary : palette.surface, borderColor: palette.border }]}>
            <Text numberOfLines={1} style={[styles.diaTexto, { color: ativo ? palette.primaryContent : palette.textPrimary }]}>{dia.titulo}</Text>
            <Text numberOfLines={2} style={[styles.diaFicha, { color: ativo ? palette.primaryContent : palette.textSecondary }]}>{fichaDia?.tipoTreino ?? fichaDia?.nomeTreino ?? 'Sem ficha cadastrada'}</Text>
          </Pressable>;
        })}
      </ScrollView>
      {treinos.isLoading ? <ActivityIndicator color={palette.primaryPressed} /> : null}
      {treinos.isError ? <><AuthMessage alert>Não foi possível carregar suas fichas.</AuthMessage><AuthButton label="Tentar novamente" secondary onPress={() => void treinos.refetch()} disabled={treinos.isFetching} /></> : null}
      {!treinos.isLoading && treinos.data?.length === 0 ? <TextoPainel>Você ainda não tem fichas de treino cadastradas.</TextoPainel> : null}
    </View>

    <CartaoMobile key={diaSelecionado} titulo={fichaEhDescanso ? 'Descanso programado' : treino?.nomeTreino ?? `Treino de ${dias.find((dia) => dia.id === diaSelecionado)?.titulo ?? ''}`}>
      <Text style={[styles.eyebrow, { color: palette.textSecondary }]}>{fichaEhDescanso ? `DESCANSO TOTAL — ${dias.find((dia) => dia.id === diaSelecionado)?.titulo.toLocaleUpperCase('pt-BR')}` : treino?.tipoTreino?.toLocaleUpperCase('pt-BR') ?? `TREINO — ${dias.find((dia) => dia.id === diaSelecionado)?.titulo.toLocaleUpperCase('pt-BR')}`}</Text>
      {treino?.tipoTreino && !fichaEhDescanso ? <TextoPainel>{treino.tipoTreino}</TextoPainel> : null}
      {fichaEhDescanso ? <View style={[styles.badgeDescanso, { backgroundColor: palette.surfaceMuted, borderColor: palette.border }]}><Text style={[styles.badgeDescansoTexto, { color: palette.textSecondary }]}>DESCANSO</Text></View>
        : treino ? <View style={[styles.badgeDescanso, { backgroundColor: '#d1fae5', borderColor: '#a7f3d0' }]}><Text style={[styles.badgeDescansoTexto, { color: palette.primary }]}>ATIVO</Text></View> : null}
      {treino ? <TextoPainel>{exerciciosConcluidos} de {treino.exercicios.length} exercícios concluídos</TextoPainel> : null}
      {diaAtual && sessao.isLoading ? <ActivityIndicator color={palette.primaryPressed} /> : null}
      {diaAtual && sessao.isError ? <AuthMessage alert>A ficha foi carregada, mas não conseguimos consultar a sessão de hoje.</AuthMessage> : null}
      {diaAtual && sessao.data ? <View style={[styles.statusBox, { borderColor: palette.border }]}>
        <View style={styles.statusLinha}><View><Text style={[styles.statusTexto, { color: palette.textPrimary }]}>{rotuloStatus[status] ?? status}</Text>
          <Text style={[styles.statusLegenda, { color: palette.textSecondary }]}>{sessao.data.seriesConcluidas}/{sessao.data.totalSeries} séries registradas</Text></View>
          <Text accessibilityLabel="Tempo de treino" style={[styles.cronometro, { color: palette.textPrimary }]}>{formatarTempo(tempoSessao)}</Text></View>
        <View style={[styles.progressoTrilho, { backgroundColor: palette.background }]}><View style={[styles.progressoBarra, { width: `${exercicios.length ? exerciciosConcluidos / exercicios.length * 100 : 0}%`, backgroundColor: palette.primaryPressed }]} /></View>
        {status === 'PENDENTE' ? <AuthButton label="Iniciar treino" onPress={() => comecar.mutate()} busy={comecar.isPending} /> : null}
        {status === 'EM_ANDAMENTO' ? <View style={styles.acoes}><View style={styles.acao}><AuthButton label="Pausar" secondary onPress={() => acaoSessao.mutate('pausar')} busy={acaoSessao.isPending} /></View></View> : null}
        {status === 'PAUSADO' ? <AuthButton label="Retomar treino" onPress={() => acaoSessao.mutate('retomar')} busy={acaoSessao.isPending} /> : null}
        {status !== 'CONCLUIDO' && status !== 'PENDENTE' ? <AuthButton label="Encerrar treino" secondary onPress={confirmarEncerramento} busy={acaoSessao.isPending} /> : null}
        {status === 'CONCLUIDO' ? <AuthMessage>Treino concluído. As séries e o tempo registrados permanecem no histórico.</AuthMessage> : null}
      </View> : null}
      {(comecar.isError || acaoSessao.isError) ? <AuthMessage alert>Não foi possível atualizar a sessão. Confira a conexão e tente novamente.</AuthMessage> : null}
      {sessao.data && status !== 'CONCLUIDO' ? <View style={[styles.descansoCard, { borderColor: palette.border }]}>
        <Text style={[styles.label, { color: palette.textPrimary }]}>Descanso entre séries</Text>
        <View style={styles.descansos}>{[30, 60, 90, 120].map((segundos) => <Pressable key={segundos} accessibilityRole="button" accessibilityState={{ selected: duracaoDescanso === segundos }} onPress={() => setDuracaoDescanso(segundos)}
          style={[styles.descansoChip, { backgroundColor: duracaoDescanso === segundos ? palette.primary : palette.surface, borderColor: palette.border }]}>
          <Text style={[styles.grupoTexto, { color: palette.textPrimary }]}>{segundos}s</Text></Pressable>)}</View>
        {descansoAtivo || descansoRestante > 0 ? <View style={styles.descansoEmCurso}>
          <Text accessibilityLiveRegion="polite" style={[styles.descansoTempo, { color: palette.textPrimary }]}>{formatarTempo(descansoRestante)}</Text>
          <View style={styles.descansoControles}><AuthButton label={descansoAtivo ? 'Pausar' : 'Retomar'} secondary onPress={() => setDescansoAtivo((ativo) => !ativo)} />
            <AuthButton label="+15s" secondary onPress={() => setDescansoRestante((valor) => valor + 15)} />
            <AuthButton label="Concluir" onPress={() => { setDescansoAtivo(false); setDescansoRestante(0); }} /></View>
        </View> : null}
      </View> : null}
      {!treino ? <>
        <View style={[styles.vazioProgramado, { borderColor: palette.border }]}><Text style={[styles.textoVazio, { color: palette.textSecondary }]}>Nenhuma ficha encontrada para este dia. Crie uma ficha para planejar seus exercícios.</Text></View>
        <AuthButton label="Criar ficha deste dia" onPress={() => { setNomeNovaFicha(dias.find((dia) => dia.id === diaSelecionado)?.titulo ?? 'Meu treino'); setModalNovaFicha(true); }} />
      </> : null}
      {treino ? <AuthButton label={catalogoAberto ? 'Fechar catálogo' : '+ Adicionar exercício'} secondary onPress={() => setCatalogoAberto((aberto) => !aberto)} /> : null}
    </CartaoMobile>

    {fichaEhDescanso || treino ? <View style={styles.secaoExercicios}>
      <Text accessibilityRole="header" style={[styles.tituloExercicios, { color: palette.textPrimary }]}>Exercícios Programados</Text>
      {fichaEhDescanso ? <View style={[styles.vazioProgramado, { borderColor: palette.border }]}><Text style={[styles.textoVazio, { color: palette.textSecondary }]}>Dia reservado para recuperação. Nenhum exercício pendente.</Text></View> : null}
      {treino && !fichaEhDescanso && exercicios.length === 0 ? <View style={[styles.vazioProgramado, { borderColor: palette.border }]}><Text style={[styles.textoVazio, { color: palette.textSecondary }]}>Esta ficha ainda não tem exercícios.</Text></View> : null}
      {exercicios.map((exercicio) => {
        const seriesExercicio = series.filter((item) => item.exercicioId === exercicio.id);
        const feitas = seriesExercicio.filter((item) => item.status === 'CONCLUIDA').length;
        const ultima = ultimasExecucoes[exercicios.findIndex((item) => item.id === exercicio.id)]?.data;
        const aberto = exercicioAberto[exercicio.id] ?? true;
        return <View key={exercicio.id} style={[styles.exercicio, { borderColor: palette.border }]}>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: aberto }} accessibilityLabel={`${aberto ? 'Recolher' : 'Expandir'} ${exercicio.nome}`} onPress={() => setExercicioAberto((atual) => ({ ...atual, [exercicio.id]: !aberto }))} style={styles.nomeLinha}>
            <View style={[styles.iconeExercicio, { backgroundColor: `${palette.primary}18` }]}><Dumbbell size={18} color={palette.primary} /></View>
            <View style={styles.exercicioTitulo}><Text numberOfLines={2} style={[styles.nomeExercicio, { color: palette.textPrimary }]}>{exercicio.nome}</Text>
              <Text style={[styles.detalhe, { color: palette.textSecondary }]}>{exercicio.series ?? '—'} séries × {exercicio.repeticoes ?? '—'} rep. {exercicio.grupoMuscular ? `· ${rotuloGrupoMuscular(exercicio.grupoMuscular)}` : ''}</Text></View>
            <Text style={[styles.detalhe, { color: palette.textSecondary }]}>{sessao.data ? `${feitas}/${exercicio.series ?? seriesExercicio.length}` : ''}</Text>
            {aberto ? <ChevronUp size={21} color={palette.textSecondary} /> : <ChevronDown size={21} color={palette.textSecondary} />}
          </Pressable>
          {aberto ? <>
          {exercicio.descricao ? <TextoPainel>{exercicio.descricao}</TextoPainel> : null}
          {sessao.data ? <Text style={[styles.progresso, { color: palette.textSecondary }]}>{feitas}/{exercicio.series ?? seriesExercicio.length} séries concluídas{ultima && (ultima.data || ultima.ultimaCarga !== null || ultima.ultimasRepeticoes !== null) ? ` · Última sessão: ${ultima.ultimaCarga ?? 'sem carga'} kg × ${ultima.ultimasRepeticoes ?? '—'} reps` : ''}</Text> : null}
          {ultima?.data ? <Text style={[styles.detalhe, { color: palette.textSecondary }]}>Sugestão baseada em {formatarDataLocal(ultima.data)}</Text> : null}
          {podeRegistrar ? <>
            <View style={styles.campos}><View style={styles.campo}><Text style={[styles.label, { color: palette.textSecondary }]}>Carga (kg)</Text><TextInput accessibilityLabel={`Carga para ${exercicio.nome}`} value={cargas[exercicio.id] ?? (ultima?.ultimaCarga !== null && ultima?.ultimaCarga !== undefined ? String(ultima.ultimaCarga) : '')} onChangeText={(value) => setCargas((old) => ({ ...old, [exercicio.id]: value }))} keyboardType="decimal-pad" inputMode="decimal" placeholder="Sem carga" placeholderTextColor={palette.textSecondary} style={[styles.input, { color: palette.textPrimary, borderColor: palette.border, backgroundColor: palette.background }]} /></View>
              <View style={styles.campo}><Text style={[styles.label, { color: palette.textSecondary }]}>Repetições</Text><TextInput accessibilityLabel={`Repetições para ${exercicio.nome}`} value={repeticoes[exercicio.id] ?? (ultima?.ultimasRepeticoes ? String(ultima.ultimasRepeticoes) : exercicio.repeticoes ? String(exercicio.repeticoes) : '')} onChangeText={(value) => setRepeticoes((old) => ({ ...old, [exercicio.id]: value }))} keyboardType="number-pad" inputMode="numeric" placeholder="Ex.: 10" placeholderTextColor={palette.textSecondary} style={[styles.input, { color: palette.textPrimary, borderColor: palette.border, backgroundColor: palette.background }]} /></View></View>
            <AuthButton label="+ Registrar próxima série" onPress={() => salvarSerie(exercicio)} busy={criarSerie.isPending} />
          </> : null}
          {seriesExercicio.map((serie) => <LinhaSerie key={`${serie.id}-${serie.carga}-${serie.repeticoes}-${serie.status}`} serie={serie} palette={palette} editavel={podeRegistrar && serie.status !== 'CONCLUIDA'} removivel={podeRegistrar} busy={finalizarSerie.isPending || salvarSerieEditada.isPending || excluirSerieSalva.isPending}
            onSalvar={(carga, reps) => salvarSerieEditada.mutate({ serie, carga, reps })}
            onConcluir={(carga, reps) => finalizarSerie.mutate({ serie, carga, reps })}
            onExcluir={() => mostrarRemocaoSerie(serie)} />)}
          {podeRemoverExercicio ? <AuthButton label="Remover exercício da ficha" secondary onPress={() => mostrarRemocaoExercicio(exercicio, seriesExercicio.length > 0)} busy={excluirExercicioSalvo.isPending} /> : null}
          </> : null}
        </View>;
      })}
      {criarSerie.isError || finalizarSerie.isError || salvarSerieEditada.isError || excluirSerieSalva.isError || excluirExercicioSalvo.isError ? <AuthMessage alert>Não foi possível salvar esta alteração. Confira a conexão e tente novamente.</AuthMessage> : null}
    </View> : null}

    {catalogoAberto && treino ? <>
      <View style={styles.seletorGrupoArea}>
        <Text style={[styles.label, { color: palette.textPrimary }]}>Grupo muscular do catálogo</Text>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: grupoAberto }} onPress={() => setGrupoAberto((aberto) => !aberto)} style={[styles.seletor, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <Text style={[styles.seletorTexto, { color: palette.textPrimary }]}>{gruposMusculares.find((grupo) => grupo.id === grupoMuscular)?.nome ?? 'Peitoral'}</Text>
          {grupoAberto ? <ChevronUp size={18} color={palette.textSecondary} /> : <ChevronDown size={18} color={palette.textSecondary} />}
        </Pressable>
      </View>
      {grupoAberto ? <View style={styles.opcoesSeletor}>{gruposMusculares.map((grupo) => <FiltroChip key={grupo.id} label={grupo.nome} selected={grupoMuscular === grupo.id} palette={palette} onPress={() => { setGrupoMuscular(grupo.id); setGrupoAberto(false); }} />)}</View> : null}
      <CartaoMobile titulo="Catálogo de exercícios">
      <AuthField label="Buscar por nome" value={buscaCatalogo} onChangeText={setBuscaCatalogo} placeholder="Ex.: supino" returnKeyType="search" onSubmitEditing={enviarBuscaCatalogo} />
      <AuthButton label="Buscar exercícios" secondary onPress={enviarBuscaCatalogo} busy={catalogo.isFetching} disabled={catalogo.isFetching} />
      <View style={styles.campos}><View style={styles.campoFiltro}>
        <Text style={[styles.label, { color: palette.textPrimary }]}>Equipamento</Text>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: equipamentoAberto }} onPress={() => setEquipamentoAberto((aberto) => !aberto)} style={[styles.seletor, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <Text style={[styles.seletorTexto, { color: palette.textPrimary }]}>{filtrosEquipamento.find((filtro) => filtro.id === equipamentoFiltro)?.label ?? 'Todos'}</Text>{equipamentoAberto ? <ChevronUp size={16} color={palette.textSecondary} /> : <ChevronDown size={16} color={palette.textSecondary} />}
        </Pressable>
        {equipamentoAberto ? <View style={styles.opcoesSeletor}>{filtrosEquipamento.map((filtro) => <FiltroChip key={filtro.id} label={filtro.label} selected={equipamentoFiltro === filtro.id} palette={palette} onPress={() => { setEquipamentoFiltro(filtro.id); setEquipamentoAberto(false); }} />)}</View> : null}
      </View><View style={styles.campoFiltro}>
        <Text style={[styles.label, { color: palette.textPrimary }]}>Dificuldade</Text>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: nivelAberto }} onPress={() => setNivelAberto((aberto) => !aberto)} style={[styles.seletor, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <Text style={[styles.seletorTexto, { color: palette.textPrimary }]}>{filtrosNivel.find((filtro) => filtro.id === nivelFiltro)?.label ?? 'Todas'}</Text>{nivelAberto ? <ChevronUp size={16} color={palette.textSecondary} /> : <ChevronDown size={16} color={palette.textSecondary} />}
        </Pressable>
        {nivelAberto ? <View style={styles.opcoesSeletor}>{filtrosNivel.map((filtro) => <FiltroChip key={filtro.id} label={filtro.label} selected={nivelFiltro === filtro.id} palette={palette} onPress={() => { setNivelFiltro(filtro.id); setNivelAberto(false); }} />)}</View> : null}
      </View></View>
      <View style={styles.campos}><View style={styles.campo}><AuthField label="Séries sugeridas" value={seriesPadrao} onChangeText={setSeriesPadrao} keyboardType="number-pad" inputMode="numeric" /></View>
        <View style={styles.campo}><AuthField label="Repetições sugeridas" value={repeticoesPadrao} onChangeText={setRepeticoesPadrao} keyboardType="number-pad" inputMode="numeric" /></View></View>
      {catalogo.isLoading ? <ActivityIndicator color={palette.primaryPressed} /> : null}
      {catalogo.isError ? <><AuthMessage alert>Não foi possível carregar o catálogo de exercícios.</AuthMessage><AuthButton label="Tentar novamente" secondary onPress={() => void catalogo.refetch()} disabled={catalogo.isFetching} /></> : null}
      {catalogo.data?.length === 0 ? <TextoPainel>Nenhum exercício disponível para este grupo.</TextoPainel> : null}
      {catalogoFiltrado.length === 0 && catalogo.data && catalogo.data.length > 0 ? <TextoPainel>Nenhum exercício corresponde aos filtros selecionados.</TextoPainel> : null}
      {catalogoFiltrado.map((exercicio) => {
        const jaAdicionado = nomesExercicios.has(exercicio.name.trim().toLocaleLowerCase('pt-BR'));
        return <View key={`${exercicio.muscle}-${exercicio.name}`} style={[styles.exercicioCatalogo, { borderColor: palette.border }]}>
          <View style={styles.nomeLinha}><View style={[styles.iconeExercicio, { backgroundColor: `${palette.primary}18` }]}><Dumbbell size={18} color={palette.primary} /></View>
            <View style={styles.exercicioTitulo}><Text numberOfLines={2} style={[styles.nomeExercicio, { color: palette.textPrimary }]}>{exercicio.name}</Text>
              <Text style={[styles.detalhe, { color: palette.textSecondary }]}>{rotuloGrupoMuscular(exercicio.muscle)} · {rotuloEquipamento(exercicio.equipment)} · {rotuloNivel(exercicio.difficulty)}</Text></View></View>
          {exercicio.instructions ? <Text numberOfLines={3} style={[styles.instrucaoCatalogo, { color: palette.textSecondary }]}>{exercicio.instructions}</Text> : null}
          <AuthButton label={jaAdicionado ? 'Já faz parte desta ficha' : 'Adicionar à ficha'} secondary={jaAdicionado} disabled={jaAdicionado || adicionarExercicio.isPending} onPress={() => incluirExercicio(exercicio)} busy={!jaAdicionado && adicionarExercicio.isPending} />
        </View>;
      })}
      {adicionarExercicio.isError ? <AuthMessage alert>{(adicionarExercicio.error as { status?: number })?.status === 409 ? 'Este exercício já faz parte do treino atual.' : 'Não foi possível adicionar o exercício. Tente novamente.'}</AuthMessage> : null}
      {adicionarExercicio.isSuccess ? <AuthMessage>Exercício adicionado à ficha.</AuthMessage> : null}
      </CartaoMobile>
    </> : null}

    <Modal visible={modalNovaFicha} animationType="slide" onRequestClose={() => setModalNovaFicha(false)}>
      <View style={[styles.modalFicha, { backgroundColor: palette.background }]}>
        <Text accessibilityRole="header" style={[styles.modalTitulo, { color: palette.textPrimary }]}>Criar ficha de treino</Text>
        <TextoPainel>{dias.find((dia) => dia.id === diaSelecionado)?.titulo}</TextoPainel>
        <AuthField label="Nome da ficha" value={nomeNovaFicha} onChangeText={setNomeNovaFicha} placeholder="Ex.: Peito e tríceps" maxLength={100} />
        {criarFicha.isError ? <AuthMessage alert>{(criarFicha.error as { status?: number })?.status === 409 ? 'Já existe uma ficha para este dia.' : 'Não foi possível criar a ficha. Tente novamente.'}</AuthMessage> : null}
        <AuthButton label="Criar e escolher exercícios" onPress={() => { if (nomeNovaFicha.trim()) criarFicha.mutate(); }} busy={criarFicha.isPending} disabled={!nomeNovaFicha.trim()} />
        <AuthButton label="Cancelar" secondary onPress={() => setModalNovaFicha(false)} disabled={criarFicha.isPending} />
      </View>
    </Modal>
  </PainelMobile>;
}

function normalizarEnumCatalogo(value: string): string {
  return value.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR')
    .replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
}

function rotuloGrupoMuscular(value: string): string {
  const labels: Record<string, string> = {
    chest: 'Peitoral', back: 'Costas', lats: 'Dorsais', middle_back: 'Meio das costas', upper_back: 'Parte superior das costas', lower_back: 'Lombar',
    legs: 'Pernas', biceps: 'Bíceps', triceps: 'Tríceps', shoulders: 'Ombros', deltoids: 'Deltoides', forearms: 'Antebraços',
    core: 'Abdômen', abs: 'Abdômen', abdominals: 'Abdômen', glutes: 'Glúteos', gluteus: 'Glúteos', hamstrings: 'Posterior de coxa',
    quadriceps: 'Quadríceps', quads: 'Quadríceps', calves: 'Panturrilhas', traps: 'Trapézio', trapezius: 'Trapézio',
    abductors: 'Abdutores', adductors: 'Adutores', neck: 'Pescoço', full_body: 'Corpo inteiro',
  };
  return labels[normalizarEnumCatalogo(value)] ?? 'Grupo não informado';
}

function rotuloEquipamento(value: string): string {
  const labels: Record<string, string> = {
    barbell: 'Barra', dumbbell: 'Halteres', machine: 'Máquina', cable: 'Cabo', body_only: 'Peso corporal', bodyweight: 'Peso corporal',
    no_equipment: 'Sem equipamento', none: 'Sem equipamento', bands: 'Elástico', resistance_band: 'Elástico', kettlebells: 'Kettlebell', kettlebell: 'Kettlebell',
    medicine_ball: 'Bola medicinal', exercise_ball: 'Bola de exercício', stability_ball: 'Bola de estabilidade', foam_roll: 'Rolo de liberação',
    e_z_curl_bar: 'Barra W', ez_bar: 'Barra W', trap_bar: 'Barra hexagonal', other: 'Outro',
  };
  const equipamentos = value.split(/[,;]+/).map((item) => normalizarEnumCatalogo(item)).filter(Boolean);
  return equipamentos.length ? equipamentos.map((item) => labels[item] ?? 'Outro').join(', ') : 'Não informado';
}

function rotuloNivel(value: string): string {
  const labels: Record<string, string> = { beginner: 'Iniciante', novice: 'Iniciante', intermediate: 'Intermediário', advanced: 'Avançado', expert: 'Avançado' };
  return labels[normalizarEnumCatalogo(value)] ?? 'Não informado';
}
function formatarDataLocal(value: string): string {
  const [ano, mes, dia] = value.split('-');
  return ano && mes && dia ? `${dia}/${mes}/${ano}` : value;
}

function LinhaSerie({ serie, palette, editavel, removivel, busy, onSalvar, onConcluir, onExcluir }: {
  serie: SerieExecucao;
  palette: ReturnType<typeof useTheme>['palette'];
  editavel: boolean;
  removivel: boolean;
  busy: boolean;
  onSalvar: (carga: number | null, reps: number) => void;
  onConcluir: (carga: number | null, reps: number) => void;
  onExcluir: () => void;
}) {
  const [carga, setCarga] = useState(serie.carga === null ? '' : String(serie.carga));
  const [reps, setReps] = useState(serie.repeticoes === null ? '' : String(serie.repeticoes));
  const cargaNormalizada = carga.trim().replace(',', '.');
  const cargaValida = !cargaNormalizada || (Number.isFinite(Number(cargaNormalizada)) && Number(cargaNormalizada) >= 0);
  const repsNumero = Number(reps);
  const repsValida = Number.isInteger(repsNumero) && repsNumero > 0;
  const cargaNumero = cargaNormalizada ? Number(cargaNormalizada) : null;

  return <View style={[styles.serieLinha, { backgroundColor: serie.status === 'CONCLUIDA' ? `${palette.primary}18` : palette.background, borderColor: palette.border }]}>
    <View style={styles.serieCabecalho}>
      <Text style={[styles.serieTexto, { color: palette.textPrimary }]}>Série {serie.numeroSerie}</Text>
      <Text style={[styles.detalhe, { color: palette.textSecondary }]}>{serie.status === 'CONCLUIDA' ? 'Concluída' : 'Pendente'}</Text>
    </View>
    {editavel ? <>
      <View style={styles.campos}>
        <View style={styles.campo}><Text style={[styles.label, { color: palette.textSecondary }]}>Carga ({serie.unidadeCarga.toLowerCase()})</Text>
          <TextInput accessibilityLabel={`Carga da série ${serie.numeroSerie}`} value={carga} onChangeText={setCarga} keyboardType="decimal-pad" inputMode="decimal" placeholder="Sem carga" placeholderTextColor={palette.textSecondary} style={[styles.inputSerie, { backgroundColor: palette.surface, borderColor: palette.border, color: palette.textPrimary }]} /></View>
        <View style={styles.campo}><Text style={[styles.label, { color: palette.textSecondary }]}>Repetições</Text>
          <TextInput accessibilityLabel={`Repetições da série ${serie.numeroSerie}`} value={reps} onChangeText={setReps} keyboardType="number-pad" inputMode="numeric" placeholder="Ex.: 10" placeholderTextColor={palette.textSecondary} style={[styles.inputSerie, { backgroundColor: palette.surface, borderColor: palette.border, color: palette.textPrimary }]} /></View>
      </View>
      <View style={styles.acoesSerie}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Salvar série ${serie.numeroSerie}`} disabled={busy || !cargaValida || !repsValida} onPress={() => onSalvar(cargaNumero, repsNumero)} style={[styles.iconeAcao, { borderColor: palette.border, opacity: busy || !cargaValida || !repsValida ? 0.45 : 1 }]}>
          <Save size={19} color={palette.primary} /><Text style={[styles.acaoTexto, { color: palette.textPrimary }]}>Salvar</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={`Concluir série ${serie.numeroSerie}`} disabled={busy || !cargaValida || !repsValida} onPress={() => onConcluir(cargaNumero, repsNumero)} style={[styles.iconeAcao, { backgroundColor: palette.primary, borderColor: palette.primary, opacity: busy || !cargaValida || !repsValida ? 0.45 : 1 }]}>
          <Check size={19} color={palette.primaryContent} /><Text style={[styles.acaoTexto, { color: palette.primaryContent }]}>Concluir série</Text>
        </Pressable>
        {removivel ? <Pressable accessibilityRole="button" accessibilityLabel={`Excluir série ${serie.numeroSerie}`} disabled={busy} onPress={onExcluir} style={[styles.iconeAcao, { borderColor: palette.border }]}>
          <Trash2 size={19} color={palette.textSecondary} />
        </Pressable> : null}
      </View>
    </> : <View style={styles.serieCabecalho}>
      <Text style={[styles.serieTexto, { color: palette.textPrimary }]}>{serie.carga === null ? 'Sem carga registrada' : `${serie.carga} ${serie.unidadeCarga.toLowerCase()}`} × {serie.repeticoes ?? '—'} reps</Text>
      {removivel ? <Pressable accessibilityRole="button" accessibilityLabel={`Excluir série ${serie.numeroSerie}`} onPress={onExcluir}><Trash2 size={20} color={palette.textSecondary} /></Pressable> : null}
    </View>}
  </View>;
}

function FiltroChip({ label, selected, palette, onPress }: { label: string; selected: boolean; palette: ReturnType<typeof useTheme>['palette']; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress} style={[styles.grupoChip, { backgroundColor: selected ? palette.primary : palette.background, borderColor: palette.border }]}>
    <Text style={[styles.grupoTexto, { color: palette.textPrimary }]}>{label}</Text>
  </Pressable>;
}

const styles = StyleSheet.create({
  cabecalhoPagina: { gap: spacing.md, paddingVertical: spacing.xs }, badgeObjetivo: { alignSelf: 'flex-start', minHeight: 29, borderRadius: 18, paddingHorizontal: spacing.md, justifyContent: 'center' }, badgeObjetivoTexto: { fontSize: 11, fontWeight: '800', letterSpacing: 0.7 }, tituloPagina: { fontSize: 25, lineHeight: 32, fontWeight: '800' },
  secaoExercicios: { gap: spacing.md }, tituloExercicios: { marginTop: spacing.xs, fontSize: 20, fontWeight: '700' },
  carrosselDias: { width: '100%' }, dias: { gap: spacing.sm, paddingVertical: 3 }, dia: { minHeight: 76, borderWidth: 1, borderRadius: 14, padding: spacing.sm, justifyContent: 'center', gap: 5 },
  diaTexto: { fontSize: 12, fontWeight: '800' }, diaFicha: { fontSize: 11, lineHeight: 15, fontWeight: '600' }, diaGrupo: { fontSize: 11 }, eyebrow: { fontSize: 11, fontWeight: '800', letterSpacing: 0.8 },
  badgeDescanso: { alignSelf: 'flex-start', minHeight: 33, borderWidth: 1, borderRadius: 18, paddingHorizontal: spacing.md, justifyContent: 'center' }, badgeDescansoTexto: { fontSize: 12, fontWeight: '800' }, vazioProgramado: { minHeight: 92, borderWidth: 1, borderStyle: 'dashed', borderRadius: 15, padding: spacing.lg, justifyContent: 'center', alignItems: 'center' }, textoVazio: { textAlign: 'center', fontSize: 14, lineHeight: 20 }, statusBox: { borderWidth: 1, borderRadius: 14, padding: spacing.md, gap: spacing.md },
  statusLinha: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm, alignItems: 'center' }, statusTexto: { fontWeight: '700' }, statusLegenda: { fontSize: 13 }, cronometro: { minWidth: 88, flexShrink: 0, textAlign: 'right', fontSize: 22, fontWeight: '800', fontVariant: ['tabular-nums'] }, acoes: { flexDirection: 'row', gap: spacing.sm }, acao: { flex: 1 },
  progressoTrilho: { height: 8, borderRadius: 8, overflow: 'hidden' }, progressoBarra: { height: '100%', borderRadius: 8 }, descansoCard: { borderWidth: 1, borderRadius: 14, padding: spacing.md, gap: spacing.sm }, descansos: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }, descansoChip: { minHeight: 40, paddingHorizontal: spacing.md, borderWidth: 1, borderRadius: 10, alignItems: 'center', justifyContent: 'center' }, descansoEmCurso: { alignItems: 'center', gap: spacing.sm }, descansoTempo: { fontSize: 32, fontWeight: '800', fontVariant: ['tabular-nums'] }, descansoControles: { width: '100%', gap: spacing.xs },
  exercicio: { borderWidth: 1, borderRadius: 14, padding: spacing.md, gap: spacing.sm }, nomeLinha: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' }, exercicioTitulo: { flex: 1, minWidth: 0, gap: 3 }, iconeExercicio: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  nomeExercicio: { fontSize: 16, fontWeight: '700' }, detalhe: { fontSize: 13 }, progresso: { fontSize: 13, lineHeight: 19 }, campos: { flexDirection: 'row', gap: spacing.sm }, campo: { flex: 1, gap: 5 },
  label: { fontSize: 13, fontWeight: '600' }, input: { minHeight: 48, borderWidth: 1, borderRadius: 10, paddingHorizontal: spacing.md, fontSize: 16 },
  serieLinha: { borderWidth: 1, borderRadius: 10, padding: spacing.sm, gap: spacing.sm }, serieCabecalho: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm }, serieTexto: { fontWeight: '700', paddingVertical: spacing.xs }, inputSerie: { minHeight: 44, borderWidth: 1, borderRadius: 9, paddingHorizontal: spacing.sm, fontSize: 16 }, acoesSerie: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }, iconeAcao: { minHeight: 42, borderWidth: 1, borderRadius: 10, paddingHorizontal: spacing.sm, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 }, acaoTexto: { fontWeight: '600', fontSize: 12 },
  grupos: { gap: spacing.sm, paddingVertical: 2 }, grupoChip: { minHeight: 40, paddingHorizontal: spacing.md, borderWidth: 1, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  seletorGrupoArea: { gap: spacing.xs }, campoFiltro: { flex: 1, minWidth: 0, gap: spacing.xs }, seletor: { minHeight: 44, borderWidth: 1, borderRadius: 11, paddingHorizontal: spacing.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm }, seletorTexto: { flex: 1, fontSize: 14 }, opcoesSeletor: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, paddingTop: spacing.xs },
  grupoTexto: { fontWeight: '600' }, exercicioCatalogo: { borderWidth: 1, borderRadius: 14, padding: spacing.md, gap: spacing.sm }, instrucaoCatalogo: { fontSize: 13, lineHeight: 19 },
  modalFicha: { flex: 1, justifyContent: 'center', padding: spacing.xl, gap: spacing.md }, modalTitulo: { fontSize: 24, fontWeight: '700' },
});
