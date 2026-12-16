import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Apple, ArrowRight, Beef, CheckCircle2, Circle, Clock3, Coffee, Droplets, Dumbbell, Flame, Play, Plus, Soup, Target, TrendingUp, Utensils, Wheat, X } from 'lucide-react-native';
import { AuthButton, AuthMessage } from '../../components/auth/AuthScreen';
import { CartaoMobile, PainelMobile, TextoPainel } from '../../components/dashboard/PainelMobile';
import { useCurrentUser } from '../../hooks/useCurrentUser';
import { adicionarAgua, buscarAgua, buscarEvolucao, buscarRefeicoes, buscarSessaoHoje, buscarTreinos, dataLocalISO, dietaQueryKey, evolucaoQueryKey, removerRefeicao, sessaoQueryKey, treinosQueryKey, type TreinoDia } from '../../services/fitness';
import { buscarMetas, buscarPesoAlvo, metasQueryKey } from '../../services/profile';
import { useTheme } from '../../contexts/ThemeContext';
import { semanticColors } from '../../theme/palettes';
import { spacing } from '../../theme/tokens';

const diasSemana = [
  { id: 'segunda', label: 'Segunda-feira' }, { id: 'terca', label: 'Terça-feira' },
  { id: 'quarta', label: 'Quarta-feira' }, { id: 'quinta', label: 'Quinta-feira' },
  { id: 'sexta', label: 'Sexta-feira' }, { id: 'sabado', label: 'Sábado' }, { id: 'domingo', label: 'Domingo' },
];
const objetivoLabels: Record<string, string> = { EMAGRECER: 'Meta calculada para emagrecimento', MANTER: 'Meta calculada para manutenção', HIPERTROFIA: 'Meta calculada para hipertrofia' };
const statusSessao: Record<string, string> = { PENDENTE: 'Pendente', EM_ANDAMENTO: 'Em andamento', PAUSADO: 'Pausado', CONCLUIDO: 'Concluído' };

function diaIdDaData(data: Date): string {
  return diasSemana[(data.getDay() + 6) % 7]?.id ?? 'segunda';
}

function normalizarDia(value: string): string {
  const normalizado = value.trim().toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return normalizado.replace(/-feira$/, '').replace(/-feira/g, '');
}

function obterProximoTreino(treinos: readonly TreinoDia[] | undefined, diaHoje: string) {
  const indiceHoje = Math.max(0, diasSemana.findIndex((dia) => dia.id === diaHoje));
  for (let deslocamento = 1; deslocamento < 7; deslocamento += 1) {
    const dia = diasSemana[(indiceHoje + deslocamento) % 7];
    if (!dia) continue;
    const treino = treinos?.find((item) => normalizarDia(item.diaSemana) === dia.id && item.exercicios.length > 0);
    if (treino) return { dia, treino };
  }
  return null;
}

function formatarNumero(value: number): string {
  return value.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
}

function CartaoMetrica({ titulo, valor, meta, unidade, cor, fundo, icone, detalhe, larguraTotal = false, detalheNaLinha = false }: {
  titulo: string; valor: number; meta: number | null; unidade: string; cor: string; fundo: string;
  icone: React.ReactNode; detalhe?: React.ReactNode; larguraTotal?: boolean; detalheNaLinha?: boolean;
}) {
  const { palette } = useTheme();
  const progresso = meta && meta > 0 ? Math.min(valor / meta, 1) : 0;
  const restante = meta === null ? null : Math.max(meta - valor, 0);
  return <View accessibilityLabel={`${titulo}: ${formatarNumero(valor)} ${unidade}${meta !== null ? ` de ${formatarNumero(meta)}` : ''}`} style={[styles.metrica, larguraTotal && styles.metricaLarguraTotal, { backgroundColor: palette.surface, borderColor: palette.border }]}>
    <View style={styles.metricaTitulo}><View style={[styles.iconeMetrica, { backgroundColor: fundo }]}>{icone}</View><Text numberOfLines={2} style={[styles.rotuloMetrica, { color: palette.textSecondary }]}>{titulo}</Text></View>
    <Text style={[styles.valorMetrica, { color: palette.textPrimary }]}>{formatarNumero(valor)}<Text style={[styles.unidadeMetrica, { color: palette.textSecondary }]}> / {meta === null ? '—' : `${formatarNumero(meta)} ${unidade}`}</Text></Text>
    {detalheNaLinha ? <View style={styles.rodapeMetricaLinha}>
      <View style={[styles.trilho, styles.trilhoFlex, { backgroundColor: palette.surfaceMuted }]}><View style={[styles.progresso, { width: `${progresso * 100}%`, backgroundColor: cor }]} /></View>
      {detalhe}
    </View> : <>
      <View style={[styles.trilho, { backgroundColor: palette.surfaceMuted }]}><View style={[styles.progresso, { width: `${progresso * 100}%`, backgroundColor: cor }]} /></View>
      {detalhe ?? (restante !== null ? <Text style={[styles.detalheMetrica, { color: palette.textSecondary }]}>{formatarNumero(restante)} {unidade} restantes</Text> : null)}
    </>}
  </View>;
}

function iconeRefeicao(nome: string) {
  const texto = nome.toLocaleLowerCase('pt-BR');
  if (texto.includes('café') || texto.includes('manha')) return Coffee;
  if (texto.includes('almoço') || texto.includes('jantar')) return Soup;
  if (texto.includes('lanche')) return Apple;
  return Utensils;
}

export default function Inicio() {
  const { palette } = useTheme();
  const client = useQueryClient();
  const hoje = dataLocalISO();
  const diaHoje = diaIdDaData(new Date());
  const chaveRefeicoes = [...dietaQueryKey(hoje), 'refeicoes'] as const;
  const chaveAgua = [...dietaQueryKey(hoje), 'agua'] as const;
  const usuario = useCurrentUser();
  const usuarioId = usuario.data?.id;
  const metas = useQuery({ queryKey: metasQueryKey, queryFn: buscarMetas });
  const refeicoes = useQuery({ queryKey: chaveRefeicoes, queryFn: () => buscarRefeicoes(hoje) });
  const agua = useQuery({ queryKey: chaveAgua, queryFn: () => buscarAgua(hoje) });
  const treinos = useQuery({ queryKey: treinosQueryKey, queryFn: buscarTreinos });
  const evolucao = useQuery({ queryKey: evolucaoQueryKey, queryFn: buscarEvolucao });
  const [pesoAlvo, setPesoAlvo] = useState<number | null>(null);
  const treinoHoje = treinos.data?.find((item) => normalizarDia(item.diaSemana) === diaHoje) ?? null;
  const diaProximoTreino = obterProximoTreino(treinos.data, diaHoje);
  const sessao = useQuery({
    queryKey: treinoHoje ? sessaoQueryKey(treinoHoje.id, hoje) : ['fitness', 'sessao', 'inicio-sem-treino', hoje],
    queryFn: () => buscarSessaoHoje(treinoHoje!.id),
    enabled: Boolean(treinoHoje),
  });

  useEffect(() => {
    let ativo = true;
    if (usuarioId == null) return () => { ativo = false; };
    void buscarPesoAlvo(usuarioId).then((alvo) => { if (ativo) setPesoAlvo(alvo); }).catch(() => { if (ativo) setPesoAlvo(null); });
    return () => { ativo = false; };
  }, [usuarioId]);

  const totais = (refeicoes.data ?? []).reduce((acc, refeicao) => {
    for (const alimento of refeicao.alimentos) {
      acc.calorias += alimento.calorias;
      acc.proteinas += alimento.proteinas;
      acc.carboidratos += alimento.carboidratos;
      acc.gorduras += alimento.gorduras;
    }
    return acc;
  }, { calorias: 0, proteinas: 0, carboidratos: 0, gorduras: 0 });
  const aguaMl = (agua.data ?? []).reduce((total, registro) => total + registro.quantidadeMl, 0);
  const pesos = [...(evolucao.data?.pesos ?? [])].sort((a, b) => b.data.localeCompare(a.data));
  const ultimoPeso = pesos[0] ?? null;
  const pesoAtual = ultimoPeso?.peso ?? usuario.data?.metricas?.peso ?? null;
  const refeicoesHoje = refeicoes.data ?? [];
  const concluidas = refeicoesHoje.filter((refeicao) => refeicao.status === 'CONCLUIDA').length;
  const carregando = [metas, refeicoes, agua, treinos].some((consulta) => consulta.isLoading);
  const erros = [usuario, metas, refeicoes, agua, treinos, evolucao].some((consulta) => consulta.isError);

  const registrarAgua = useMutation({
    mutationFn: (quantidadeMl: number) => adicionarAgua(hoje, quantidadeMl),
    onSuccess: async () => { await client.invalidateQueries({ queryKey: chaveAgua }); },
  });
  const remover = useMutation({ mutationFn: removerRefeicao, onSuccess: async () => { await client.invalidateQueries({ queryKey: chaveRefeicoes }); } });

  function confirmarRemocao(refeicaoId: number, nome: string) {
    Alert.alert('Remover refeição?', `A refeição “${nome}” e os alimentos registrados nela serão excluídos.`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Remover', style: 'destructive', onPress: () => remover.mutate(refeicaoId) },
    ]);
  }

  function tentarNovamente() {
    void Promise.allSettled([usuario.refetch(), metas.refetch(), refeicoes.refetch(), agua.refetch(), treinos.refetch(), evolucao.refetch()]);
  }

  return <PainelMobile>
    <View style={[styles.cartaoPlano, { backgroundColor: palette.surface, borderColor: palette.border }]}>
      <View style={styles.cabecalhoPlano}>
        <Text accessibilityRole="header" style={[styles.tituloPlano, { color: palette.textPrimary }]}>Continue no seu plano</Text>
        {usuario.data?.metricas?.objetivo ? <View style={[styles.etiquetaObjetivo, { backgroundColor: '#ccfbf1' }]}>
        <Target size={15} color={palette.primary} /><Text style={[styles.textoObjetivo, { color: palette.primary }]}>{objetivoLabels[usuario.data.metricas.objetivo] ?? 'Meta nutricional personalizada'}</Text>
        </View> : null}
      </View>
      <AuthButton label="Registrar refeição" icon={<ArrowRight size={17} color={palette.primaryContent} />} onPress={() => router.navigate('/dieta')} />
      {carregando ? <ActivityIndicator color={palette.primary} /> : null}
      {erros ? <><AuthMessage alert>Alguns dados não foram atualizados. As informações disponíveis continuam visíveis.</AuthMessage>
        <AuthButton label="Atualizar painel" secondary onPress={tentarNovamente} disabled={[metas, refeicoes, agua, treinos, evolucao].some((consulta) => consulta.isFetching)} /></> : null}
      <View style={styles.gradeMetricas}>
        <CartaoMetrica titulo="Calorias" valor={totais.calorias} meta={metas.data?.calorias ?? null} unidade="kcal" cor={semanticColors.calories} fundo="#fee2e2" icone={<Flame size={17} color={semanticColors.calories} />} />
        <CartaoMetrica titulo="Proteínas" valor={totais.proteinas} meta={metas.data?.proteinas ?? null} unidade="g" cor={semanticColors.protein} fundo="#dbeafe" icone={<Beef size={17} color={semanticColors.protein} />} />
        <CartaoMetrica titulo="Carboidratos" valor={totais.carboidratos} meta={metas.data?.carboidratos ?? null} unidade="g" cor={semanticColors.carbohydrate} fundo="#fef3c7" icone={<Wheat size={17} color={semanticColors.carbohydrate} />} />
        <CartaoMetrica titulo="Gorduras" valor={totais.gorduras} meta={metas.data?.gorduras ?? null} unidade="g" cor={semanticColors.fat} fundo="#fce7f3" icone={<Droplets size={17} color={semanticColors.fat} />} />
        <CartaoMetrica titulo="Água" valor={aguaMl / 1000} meta={metas.data?.aguaMl == null ? null : metas.data.aguaMl / 1000} unidade="L" cor={semanticColors.water} fundo="#e0f2fe" larguraTotal detalheNaLinha icone={<Droplets size={17} color={semanticColors.water} />}
          detalhe={<Pressable accessibilityRole="button" accessibilityLabel="Registrar 250 mililitros de água" disabled={registrarAgua.isPending} onPress={() => registrarAgua.mutate(250)} style={[styles.aguaRapida, { backgroundColor: '#ccfbf1' }]}>
            <Text style={[styles.aguaRapidaTexto, { color: palette.primary }]}>{registrarAgua.isPending ? 'Salvando…' : '+ 250 ml'}</Text>
          </Pressable>} />
      </View>
      {registrarAgua.isError ? <AuthMessage alert>Não foi possível registrar água agora. Tente novamente.</AuthMessage> : null}
    </View>

    <CartaoMobile titulo="Refeições de hoje">
      <View style={styles.cabecalhoSecao}>
        <View style={styles.secaoDescricao}><Text style={[styles.subtituloSecao, { color: palette.textSecondary }]}>Acompanhe o que já foi registrado e o que ainda falta no dia.</Text>
          <View style={[styles.etiquetaObjetivo, { backgroundColor: '#ccfbf1' }]}><Text style={[styles.textoObjetivo, { color: palette.primary }]}>{concluidas} de {refeicoesHoje.length} concluídas</Text></View>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Criar ou adicionar refeição" onPress={() => router.navigate('/dieta')} style={[styles.botaoMais, { backgroundColor: palette.primary }]}><Plus size={20} color={palette.primaryContent} /></Pressable>
      </View>
      {refeicoes.isLoading ? <ActivityIndicator color={palette.primary} /> : null}
      {refeicoes.isError ? <AuthMessage alert>Não foi possível carregar suas refeições de hoje.</AuthMessage> : null}
      {refeicoesHoje.map((refeicao) => {
        const Icone = iconeRefeicao(refeicao.nome);
        const concluida = refeicao.status === 'CONCLUIDA';
        return <View key={refeicao.id} style={[styles.linhaRefeicao, { backgroundColor: palette.surfaceMuted, borderColor: palette.border }]}>
          <View style={[styles.iconeRefeicao, { backgroundColor: '#ccfbf1' }]}><Icone size={20} color={palette.primary} /></View>
          <View style={styles.conteudoRefeicao}>
            <View style={styles.nomeHorarioRefeicao}>
              <Text numberOfLines={1} style={[styles.nomeRefeicao, styles.nomeRefeicaoFlex, { color: palette.textPrimary }]}>{refeicao.nome}</Text>
              <View style={styles.horarioLinha}><Clock3 size={12} color={palette.textSecondary} /><Text style={[styles.subtituloBloco, { color: palette.textSecondary }]}>{refeicao.horario ?? '—'}</Text></View>
            </View>
            <Text numberOfLines={1} style={[styles.subtituloBloco, { color: palette.textSecondary }]}>{refeicao.alimentos.length ? `${refeicao.alimentos.length} alimento(s) · ${formatarNumero(refeicao.totalCalorias)} kcal` : 'Nenhum alimento registrado'}</Text>
          </View>
          <View style={styles.statusRefeicao}>{concluida ? <CheckCircle2 size={16} color={semanticColors.success} /> : <Circle size={15} color={palette.textSecondary} />}
            <Text style={[styles.statusTexto, { color: concluida ? semanticColors.success : palette.textSecondary }]}>{concluida ? 'Concluída' : 'Pendente'}</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={`Remover refeição ${refeicao.nome}`} disabled={remover.isPending} onPress={() => confirmarRemocao(refeicao.id, refeicao.nome)} style={styles.botaoRemover}>
            <X size={16} color={palette.textSecondary} />
          </Pressable>
        </View>;
      })}
      {!refeicoes.isLoading && !refeicoes.isError && !refeicoesHoje.length ? <TextoPainel>Nenhuma refeição foi registrada hoje. Toque em + para criar uma na Dieta.</TextoPainel> : null}
      {remover.isError ? <AuthMessage alert>Não foi possível remover essa refeição. Tente novamente.</AuthMessage> : null}
      <Pressable accessibilityRole="button" onPress={() => router.navigate('/dieta')} style={styles.linkRodape}><Text style={[styles.linkTexto, { color: palette.primary }]}>Ver plano completo</Text><ArrowRight size={15} color={palette.primary} /></Pressable>
    </CartaoMobile>

    <CartaoMobile titulo="Treino de hoje">
      <View style={styles.cabecalhoSecao}><TextoPainel>Sua ficha programada para hoje.</TextoPainel>
        <Pressable accessibilityRole="button" onPress={() => router.navigate('/treinos')} style={styles.linkRodape}><Text style={[styles.linkTexto, { color: palette.primary }]}>Ver ficha completa</Text><ArrowRight size={15} color={palette.primary} /></Pressable>
      </View>
      {treinos.isLoading ? <ActivityIndicator color={palette.primary} /> : null}
      {treinos.isError ? <AuthMessage alert>Não foi possível consultar sua ficha de treino.</AuthMessage> : null}
      {treinoHoje ? <View style={[styles.blocoTreino, { backgroundColor: palette.surfaceMuted }]}>
        <View style={[styles.iconeTreino, { backgroundColor: '#ccfbf1' }]}><Dumbbell size={20} color={palette.primary} /></View>
        <View style={styles.conteudoRefeicao}><Text style={[styles.nomeRefeicao, { color: palette.textPrimary }]}>{treinoHoje.tipoTreino ?? treinoHoje.nomeTreino}</Text>
          <Text style={[styles.subtituloBloco, { color: palette.textSecondary }]}>Hoje · {diasSemana.find((dia) => dia.id === diaHoje)?.label ?? 'Hoje'}</Text>
          {treinoHoje.exercicios.length === 0 ? <Text style={[styles.subtituloBloco, { color: palette.textSecondary }]}>Nenhum exercício cadastrado para hoje ainda.</Text> : null}
          {sessao.data ? <Text style={[styles.subtituloBloco, { color: palette.textSecondary }]}>{statusSessao[sessao.data.status] ?? sessao.data.status} · {sessao.data.seriesConcluidas}/{sessao.data.totalSeries} séries</Text> : null}
        </View>
      </View> : !treinos.isLoading && !treinos.isError ? <View style={[styles.blocoTreino, { backgroundColor: palette.surfaceMuted }]}>
        <View style={[styles.iconeTreino, { backgroundColor: '#ccfbf1' }]}><Dumbbell size={20} color={palette.primary} /></View>
        <View style={styles.conteudoRefeicao}><Text style={[styles.nomeRefeicao, { color: palette.textPrimary }]}>Nenhum treino cadastrado para hoje</Text>
          <Text style={[styles.subtituloBloco, { color: palette.textSecondary }]}>{diaProximoTreino ? `Próxima ficha: ${diaProximoTreino.treino.nomeTreino} · ${diaProximoTreino.dia.label}` : 'Cadastre uma ficha para acompanhar o plano semanal.'}</Text>
        </View>
      </View> : null}
      <AuthButton label={!treinoHoje || treinoHoje.exercicios.length === 0 ? 'Montar ficha de hoje' : 'Ver ficha de treino'} icon={<Play size={17} color={palette.primaryContent} />} onPress={() => router.navigate('/treinos')} />
    </CartaoMobile>

    <CartaoMobile titulo="Evolução do peso">
      <View style={styles.evolucaoResumo}>
        <View style={styles.evolucaoColuna}><Text style={[styles.rotuloMetrica, { color: palette.textSecondary }]}>Peso atual</Text><Text style={[styles.pesoValor, { color: palette.textPrimary }]}>{pesoAtual == null ? '—' : `${formatarNumero(pesoAtual)} kg`}</Text></View>
        <View style={[styles.divisorVertical, { backgroundColor: palette.border }]} />
        <View style={styles.evolucaoColuna}><Text style={[styles.rotuloMetrica, { color: palette.textSecondary }]}>Peso-meta</Text>
          <Pressable accessibilityRole="button" onPress={() => router.navigate('/perfil')} style={styles.linkRodape}><Text style={[styles.linkTexto, { color: palette.primary }]}>{pesoAlvo == null ? 'Definir meta' : `${formatarNumero(pesoAlvo)} kg`}</Text><ArrowRight size={15} color={palette.primary} /></Pressable>
        </View>
      </View>
      <View style={styles.notaPeso}><Target size={16} color={palette.primary} /><TextoPainel>Continue registrando seu peso para acompanhar sua evolução.</TextoPainel></View>
      {evolucao.isError ? <AuthMessage alert>Não foi possível atualizar seu histórico de peso.</AuthMessage> : null}
      <Pressable accessibilityRole="button" onPress={() => router.navigate('/evolucao')} style={styles.linkRodape}><TrendingUp size={16} color={palette.primary} /><Text style={[styles.linkTexto, { color: palette.primary }]}>Abrir evolução</Text><ArrowRight size={15} color={palette.primary} /></Pressable>
    </CartaoMobile>
  </PainelMobile>;
}

const styles = StyleSheet.create({
  cartaoPlano: { width: '100%', borderWidth: 1, borderRadius: 18, padding: spacing.md, gap: spacing.md, elevation: 1, shadowColor: '#172018', shadowOpacity: 0.04, shadowRadius: 8, shadowOffset: { width: 0, height: 2 } },
  cabecalhoPlano: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm }, tituloPlano: { flex: 1, fontSize: 17, fontWeight: '700' },
  etiquetaObjetivo: { alignSelf: 'flex-start', minHeight: 30, paddingHorizontal: spacing.md, borderRadius: 18, flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  textoObjetivo: { fontWeight: '700', fontSize: 12 },
  gradeMetricas: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  metrica: { width: '48%', flexBasis: '47%', flexGrow: 1, minHeight: 94, borderWidth: 1, borderRadius: 14, padding: spacing.sm, justifyContent: 'space-between', gap: spacing.xs }, metricaLarguraTotal: { width: '100%', flexBasis: '100%', minHeight: 78 },
  metricaTitulo: { flexDirection: 'row', alignItems: 'center', gap: 4 }, iconeMetrica: { width: 28, height: 28, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  rotuloMetrica: { fontSize: 12, fontWeight: '600', flexShrink: 1 }, valorMetrica: { fontSize: 17, fontWeight: '800' }, unidadeMetrica: { fontSize: 12, fontWeight: '500' },
  trilho: { height: 6, borderRadius: 6, overflow: 'hidden' }, trilhoFlex: { flex: 1 }, rodapeMetricaLinha: { flexDirection: 'row', alignItems: 'center', gap: spacing.md }, progresso: { height: '100%', borderRadius: 6 }, detalheMetrica: { fontSize: 11 },
  aguaRapida: { minHeight: 36, alignSelf: 'flex-start', paddingHorizontal: spacing.md, justifyContent: 'center', borderRadius: 20 }, aguaRapidaTexto: { fontSize: 12, fontWeight: '700' },
  cabecalhoSecao: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: spacing.sm }, secaoDescricao: { flex: 1, gap: spacing.sm }, subtituloSecao: { fontSize: 13, lineHeight: 19 },
  botaoMais: { width: 42, height: 42, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  linhaRefeicao: { minHeight: 62, borderWidth: 1, borderRadius: 13, padding: spacing.sm, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  iconeRefeicao: { width: 38, height: 38, borderRadius: 11, alignItems: 'center', justifyContent: 'center' }, conteudoRefeicao: { flex: 1, minWidth: 0, gap: 3 }, nomeRefeicao: { fontSize: 13, fontWeight: '700' }, nomeRefeicaoFlex: { flex: 1, minWidth: 0 }, nomeHorarioRefeicao: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs }, horarioLinha: { flexDirection: 'row', alignItems: 'center', gap: 4 }, subtituloBloco: { fontSize: 11, lineHeight: 15 },
  statusRefeicao: { alignItems: 'center', gap: 3 }, statusTexto: { fontSize: 10, fontWeight: '600' }, botaoRemover: { width: 28, height: 38, alignItems: 'center', justifyContent: 'center' },
  linkRodape: { minHeight: 34, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 4, alignSelf: 'flex-end' }, linkTexto: { fontSize: 13, fontWeight: '700' },
  blocoTreino: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: 15 }, iconeTreino: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  evolucaoResumo: { flexDirection: 'row', alignItems: 'center', gap: spacing.md }, evolucaoColuna: { flex: 1, gap: spacing.xs }, divisorVertical: { width: 1, height: 53 }, pesoValor: { fontSize: 23, fontWeight: '800' }, notaPeso: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
});
