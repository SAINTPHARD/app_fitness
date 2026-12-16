import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronDown, ChevronUp } from 'lucide-react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import { useQuery } from '@tanstack/react-query';
import { TextoPainel } from '../dashboard/PainelMobile';
import { useTheme } from '../../contexts/ThemeContext';
import { buscarHistoricoDieta, type HistoricoDietaDia, type PeriodoHistoricoDieta } from '../../services/fitness';
import { semanticColors } from '../../theme/palettes';
import { spacing } from '../../theme/tokens';

const PERIODOS: { dias: PeriodoHistoricoDieta; nome: string }[] = [
  { dias: 7, nome: 'Semana' }, { dias: 30, nome: 'Mês' }, { dias: 90, nome: 'Trimestre' },
];
const chaveRelatorio = (dias: PeriodoHistoricoDieta) => ['fitness', 'relatorio', dias] as const;

function formatarDia(data: string): { data: string; dia: string } {
  const [ano = 1970, mes = 1, numero = 1] = data.split('-').map(Number);
  const local = new Date(ano, mes - 1, numero, 12);
  return {
    data: `${String(numero).padStart(2, '0')}/${String(mes).padStart(2, '0')}`,
    dia: new Intl.DateTimeFormat('pt-BR', { weekday: 'short' }).format(local).replace('.', ''),
  };
}

function formatarGramas(valor: number): string {
  return `${valor.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} g`;
}

function GraficoCalorias({ dias, carregando, erro, tentarNovamente }: {
  dias: readonly HistoricoDietaDia[]; carregando: boolean; erro: boolean; tentarNovamente: () => void;
}) {
  const { palette } = useTheme();
  const [largura, setLargura] = useState(0);
  const serie = dias.slice(-7);
  const maior = Math.max(0, ...serie.map((dia) => dia.calorias));
  const teto = Math.max(100, Math.ceil(maior / 100) * 100);
  const temDados = maior > 0;
  const esquerda = 42;
  const direita = Math.max(esquerda + 1, largura - 10);
  const topo = 12;
  const base = 126;
  const pontos = serie.map((dia, indice) => {
    const x = esquerda + (serie.length <= 1 ? 0 : (direita - esquerda) * indice / (serie.length - 1));
    const y = base - (Math.max(0, dia.calorias) / teto) * (base - topo);
    return { ...formatarDia(dia.data), calorias: dia.calorias, x, y };
  });
  const caminho = pontos.map((ponto, indice) => `${indice === 0 ? 'M' : 'L'} ${ponto.x} ${ponto.y}`).join(' ');
  const diaFinal = serie[serie.length - 1];

  return <View style={styles.blocoGrafico}>
    <View style={styles.tituloGrafico}>
      <Text accessibilityRole="header" style={[styles.subtitulo, { color: palette.textPrimary }]}>Calorias · últimos 7 dias</Text>
      {diaFinal ? <Text style={[styles.etiqueta, { color: palette.textSecondary }]}>{diaFinal.calorias.toLocaleString('pt-BR')} kcal</Text> : null}
    </View>
    {carregando ? <ActivityIndicator color={palette.primaryPressed} /> : erro
      ? <><TextoPainel>Não foi possível carregar as calorias da semana.</TextoPainel><Pressable accessibilityRole="button" onPress={tentarNovamente} style={styles.botaoRepetir}><Text style={[styles.textoBotao, { color: palette.textPrimary }]}>Tentar novamente</Text></Pressable></>
      : temDados ? <>
        <View accessibilityRole="image" accessibilityLabel={`Gráfico de calorias dos últimos sete dias. Hoje: ${diaFinal?.calorias ?? 0} quilocalorias.`} onLayout={(event) => setLargura(event.nativeEvent.layout.width)}>
          {largura > 0 ? <Svg width={largura} height={150}>
            {[0, 0.5, 1].map((fracao) => {
              const y = base - (base - topo) * fracao;
              return <Line key={fracao} x1={esquerda} x2={direita} y1={y} y2={y} stroke={palette.border} strokeWidth={1} strokeDasharray="3 4" />;
            })}
            <SvgText x={esquerda - 6} y={topo + 3} fill={palette.textSecondary} fontSize={9} textAnchor="end">{teto}</SvgText>
            <SvgText x={esquerda - 6} y={topo + (base - topo) / 2 + 3} fill={palette.textSecondary} fontSize={9} textAnchor="end">{Math.round(teto / 2)}</SvgText>
            <SvgText x={esquerda - 6} y={base + 3} fill={palette.textSecondary} fontSize={9} textAnchor="end">0</SvgText>
            {pontos.length > 1 ? <Path d={caminho} fill="none" stroke={semanticColors.calories} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" /> : null}
            {pontos.map((ponto) => <Circle key={ponto.data} cx={ponto.x} cy={ponto.y} r={4} fill={semanticColors.calories} />)}
          </Svg> : null}
        </View>
        <View style={styles.rotulosGrafico}>{pontos.map((ponto) => <View key={ponto.data} style={styles.rotuloDia}>
          <Text style={[styles.textoDia, { color: palette.textSecondary }]}>{ponto.dia}</Text>
          <Text style={[styles.textoData, { color: palette.textSecondary }]}>{ponto.data}</Text>
        </View>)}</View>
      </> : <TextoPainel>Registre refeições para começar a ver seu histórico de calorias.</TextoPainel>}
  </View>;
}

function LinhaHistorico({ dia }: { dia: HistoricoDietaDia }) {
  const { palette } = useTheme();
  const data = formatarDia(dia.data);
  return <View style={[styles.linhaHistorico, { borderColor: palette.border, backgroundColor: palette.background }]}>
    <View style={styles.cabecalhoLinha}>
      <View><Text style={[styles.dataHistorico, { color: palette.textPrimary }]}>{data.dia} · {data.data}</Text>
        <Text style={[styles.valorDestaque, { color: palette.textPrimary }]}>{dia.calorias.toLocaleString('pt-BR')} kcal</Text></View>
      <Text style={[styles.aguaPeso, { color: palette.textSecondary }]}>{(dia.aguaMl / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} L água
        {'\n'}{dia.peso === null ? '—' : `${dia.peso.toLocaleString('pt-BR')} kg`}</Text>
    </View>
    <View style={styles.macrosLinha}>
      {([
        ['Proteína', dia.proteinas], ['Carboidrato', dia.carboidratos], ['Gordura', dia.gorduras],
      ] as const).map(([rotulo, valor]) => <View key={rotulo} style={[styles.macroHistorico, { backgroundColor: palette.surface }]}>
        <Text style={[styles.rotuloMacro, { color: palette.textSecondary }]}>{rotulo}</Text>
        <Text style={[styles.valorMacro, { color: palette.textPrimary }]}>{dia.macrosDisponiveis ? formatarGramas(valor) : '—'}</Text>
      </View>)}
    </View>
  </View>;
}

export function AnalisesHistoricoDieta() {
  const { palette } = useTheme();
  const [aberta, setAberta] = useState(false);
  const [periodo, setPeriodo] = useState<PeriodoHistoricoDieta>(7);
  const semanal = useQuery({ queryKey: chaveRelatorio(7), queryFn: () => buscarHistoricoDieta(7), staleTime: 60_000, enabled: aberta });
  const historico = useQuery({ queryKey: chaveRelatorio(periodo), queryFn: () => buscarHistoricoDieta(periodo), staleTime: 60_000, enabled: aberta });
  const linhas = [...(historico.data?.dias ?? [])].filter((dia) => dia.temRegistro).reverse();
  const recarregar = () => { void historico.refetch(); };

  return <View style={[styles.cartaoAnalises, { backgroundColor: palette.surface, borderColor: palette.border }]}>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: aberta }} onPress={() => setAberta((atual) => !atual)} style={styles.cabecalhoAnalises}>
      <Text accessibilityRole="header" style={[styles.tituloAnalises, { color: palette.textPrimary }]}>Análises e histórico</Text>
      {aberta ? <ChevronUp size={20} color={palette.textSecondary} /> : <ChevronDown size={20} color={palette.textSecondary} />}
    </Pressable>
    {aberta ? <>
    <GraficoCalorias dias={semanal.data?.dias ?? []} carregando={semanal.isLoading} erro={semanal.isError} tentarNovamente={() => { void semanal.refetch(); }} />
    <View style={styles.separador} />
    <Text accessibilityRole="header" style={[styles.subtitulo, { color: palette.textPrimary }]}>Histórico diário</Text>
    <View style={styles.periodos}>
      {PERIODOS.map((item) => {
        const selecionado = item.dias === periodo;
        return <Pressable key={item.dias} accessibilityRole="button" accessibilityState={{ selected: selecionado }}
          onPress={() => setPeriodo(item.dias)} style={[styles.botaoPeriodo, { borderColor: selecionado ? palette.primaryPressed : palette.border,
            backgroundColor: selecionado ? palette.primary : palette.surface }]}>
          <Text style={[styles.textoPeriodo, { color: selecionado ? palette.primaryContent : palette.textSecondary }]}>{item.nome}</Text>
        </Pressable>;
      })}
    </View>
    {historico.isLoading ? <ActivityIndicator color={palette.primaryPressed} /> : historico.isError
      ? <><TextoPainel>Não foi possível carregar o histórico da dieta.</TextoPainel><Pressable accessibilityRole="button" onPress={recarregar} style={styles.botaoRepetir}><Text style={[styles.textoBotao, { color: palette.textPrimary }]}>Tentar novamente</Text></Pressable></>
      : <>
        {historico.data?.datasMacrosIndisponiveis.length ? <View style={[styles.aviso, { backgroundColor: palette.background, borderColor: palette.border }]}>
          <Text style={[styles.avisoTexto, { color: palette.textSecondary }]}>{historico.data.datasMacrosIndisponiveis.length} dia(s) sem dados de macros. Os valores aparecem como “—” enquanto a API não responde.</Text>
          <Pressable accessibilityRole="button" disabled={historico.isFetching} onPress={recarregar} style={styles.botaoRepetir}>
            <Text style={[styles.textoBotao, { color: palette.textPrimary }]}>{historico.isFetching ? 'Atualizando…' : 'Atualizar macros'}</Text>
          </Pressable>
        </View> : null}
        {linhas.length ? linhas.map((dia) => <LinhaHistorico key={dia.data} dia={dia} />)
          : <TextoPainel>Sem registros neste período. Refeições, água e peso registrados aparecerão aqui.</TextoPainel>}
      </>}
    </> : null}
  </View>;
}

const styles = StyleSheet.create({
  cartaoAnalises: { borderWidth: 1, borderRadius: 18, padding: spacing.lg, gap: spacing.md, elevation: 1, shadowColor: '#172018', shadowOpacity: 0.04, shadowRadius: 8, shadowOffset: { width: 0, height: 2 } },
  cabecalhoAnalises: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  tituloAnalises: { flex: 1, fontSize: 20, lineHeight: 26, fontWeight: '700' },
  blocoGrafico: { gap: spacing.md }, tituloGrafico: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: spacing.xs },
  subtitulo: { fontSize: 16, fontWeight: '700' }, etiqueta: { fontSize: 12, fontWeight: '700' }, rotulosGrafico: { flexDirection: 'row', justifyContent: 'space-between', marginLeft: 38 },
  rotuloDia: { alignItems: 'center', flex: 1 }, textoDia: { fontSize: 10, fontWeight: '700', textTransform: 'capitalize' }, textoData: { fontSize: 9, marginTop: 2 },
  separador: { height: 1, marginVertical: spacing.xs, backgroundColor: '#e5e7eb' }, periodos: { flexDirection: 'row', gap: spacing.sm },
  botaoPeriodo: { borderWidth: 1, borderRadius: 999, minHeight: 40, minWidth: 78, paddingHorizontal: spacing.md, alignItems: 'center', justifyContent: 'center' },
  textoPeriodo: { fontSize: 13, fontWeight: '700' }, linhaHistorico: { borderWidth: 1, borderRadius: 14, padding: spacing.md, gap: spacing.sm },
  cabecalhoLinha: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm }, dataHistorico: { fontSize: 13, fontWeight: '700', textTransform: 'capitalize' },
  valorDestaque: { fontSize: 17, fontWeight: '800', marginTop: 4 }, aguaPeso: { fontSize: 12, lineHeight: 18, textAlign: 'right' },
  macrosLinha: { flexDirection: 'row', gap: spacing.xs }, macroHistorico: { flex: 1, minWidth: 0, borderRadius: 10, padding: spacing.sm },
  rotuloMacro: { fontSize: 10 }, valorMacro: { fontSize: 12, fontWeight: '700', marginTop: 3 },
  aviso: { borderWidth: 1, borderRadius: 12, padding: spacing.md, gap: spacing.xs }, avisoTexto: { fontSize: 12, lineHeight: 18 },
  botaoRepetir: { alignSelf: 'flex-start', paddingVertical: spacing.sm, paddingHorizontal: spacing.md, minHeight: 40, justifyContent: 'center' }, textoBotao: { fontSize: 13, fontWeight: '700' },
});
