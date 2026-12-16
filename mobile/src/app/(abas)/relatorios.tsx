import { CalendarDays, CheckCircle2, Dumbbell, Droplets, Flame, Scale, Target } from 'lucide-react-native';
import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Fragment, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import { AuthButton, AuthMessage } from '../../components/auth/AuthScreen';
import { CartaoMobile, PainelMobile, TextoPainel } from '../../components/dashboard/PainelMobile';
import { calcularComparacao, formatarNumeroRelatorio, montarCsvRelatorio, montarHtmlRelatorio } from '../../features/relatorios/report';
import type { MetricasRelatorio, PeriodoRelatorio, RelatorioConsolidado, RelatorioDia } from '../../features/relatorios/report';
import { buscarRelatorioConsolidado } from '../../services/fitness';
import { useTheme } from '../../contexts/ThemeContext';
import { semanticColors } from '../../theme/palettes';
import { spacing } from '../../theme/tokens';

const PERIODOS: readonly { dias: PeriodoRelatorio; titulo: string }[] = [
  { dias: 7, titulo: '7 dias' }, { dias: 30, titulo: '30 dias' }, { dias: 90, titulo: '90 dias' },
];

const INDICADORES: readonly {
  chave: keyof MetricasRelatorio;
  titulo: string;
  unidade: string;
  Icon: typeof Flame;
  cor: string;
}[] = [
  { chave: 'caloriasMedia', titulo: 'Média calórica', unidade: 'kcal/dia', Icon: Flame, cor: semanticColors.calories },
  { chave: 'hidratacaoMediaMl', titulo: 'Hidratação média', unidade: 'ml/dia', Icon: Droplets, cor: semanticColors.water },
  { chave: 'variacaoPeso', titulo: 'Variação de peso', unidade: 'kg', Icon: Scale, cor: '#3578c8' },
  { chave: 'sessoesConcluidas', titulo: 'Treinos concluídos', unidade: '', Icon: CheckCircle2, cor: '#7c5cc4' },
  { chave: 'frequenciaSemanal', titulo: 'Frequência', unidade: 'treinos/semana', Icon: CalendarDays, cor: '#d28718' },
  { chave: 'aderenciaPercentual', titulo: 'Aderência à ficha', unidade: '%', Icon: Target, cor: '#0b9a8c' },
  { chave: 'volumeTotalKg', titulo: 'Volume total', unidade: 'kg', Icon: Dumbbell, cor: '#d35f83' },
];

function formatarData(data: string): string {
  const partes = data.split('-');
  return partes.length === 3 ? partes[2] + '/' + partes[1] + '/' + partes[0] : data;
}

function pontosDaSerie(dias: readonly RelatorioDia[], largura: number, peso: boolean) {
  const valores = dias.map((dia) => peso ? dia.peso : dia.calorias).filter((valor): valor is number => valor !== null);
  const minimoOriginal = valores.length ? Math.min(...valores) : 0;
  const maximoOriginal = valores.length ? Math.max(...valores) : 1;
  const margem = peso ? Math.max((maximoOriginal - minimoOriginal) * 0.18, 0.5) : 0;
  const minimo = peso ? minimoOriginal - margem : 0;
  const maximo = peso ? maximoOriginal + margem : Math.max(maximoOriginal, 1);
  const faixa = Math.max(maximo - minimo, 1);
  const esquerda = 42;
  const direita = Math.max(esquerda + 1, largura - 10);
  const topo = 12;
  const base = 132;
  const pontos = dias.flatMap((dia, indice) => {
    const valor = peso ? dia.peso : dia.calorias;
    if (valor === null) return [];
    const x = dias.length <= 1 ? (esquerda + direita) / 2 : esquerda + ((direita - esquerda) * indice) / (dias.length - 1);
    const y = base - ((valor - minimo) / faixa) * (base - topo);
    return [{ data: dia.data, valor, x, y }];
  });
  return { pontos, minimo, maximo, esquerda, direita, topo, base };
}

function GraficoLinhaRelatorio({ dias, periodo, peso = false }: {
  readonly dias: readonly RelatorioDia[];
  readonly periodo: PeriodoRelatorio;
  readonly peso?: boolean;
}) {
  const { palette } = useTheme();
  const [largura, setLargura] = useState(0);
  const dados = peso ? dias.filter((dia) => dia.peso !== null) : dias;
  const grafico = pontosDaSerie(dados, largura, peso);
  const caminho = grafico.pontos.map((ponto, indice) => (indice === 0 ? 'M' : 'L') + ' ' + ponto.x + ' ' + ponto.y).join(' ');
  const valores = grafico.pontos.map((ponto) => formatarNumeroRelatorio(ponto.valor));
  const descricao = peso
    ? 'Gráfico de peso no período. ' + grafico.pontos.map((ponto, indice) => formatarData(ponto.data) + ': ' + (valores[indice] ?? '') + ' quilos.').join(' ')
    : 'Gráfico de calorias nos últimos ' + periodo + ' dias.';
  const cor = peso ? palette.primaryPressed : semanticColors.calories;
  const marcadores = [...new Set([0, Math.floor((grafico.pontos.length - 1) / 2), grafico.pontos.length - 1])]
    .filter((indice) => indice >= 0 && indice < grafico.pontos.length);

  return (
    <View style={styles.blocoGrafico}>
      {grafico.pontos.length ? (
        <>
          <View accessible accessibilityRole="image" accessibilityLabel={descricao} onLayout={(event) => setLargura(event.nativeEvent.layout.width)}>
            {largura > 0 ? (
              <Svg width={largura} height={154}>
                {[0, 0.5, 1].map((fracao) => {
                  const y = grafico.base - (grafico.base - grafico.topo) * fracao;
                  const valor = grafico.minimo + (grafico.maximo - grafico.minimo) * fracao;
                  return (
                    <Fragment key={fracao}>
                      <Line x1={grafico.esquerda} x2={grafico.direita} y1={y} y2={y} stroke={palette.border} strokeWidth={1} strokeDasharray="3 4" />
                      <SvgText x={grafico.esquerda - 6} y={y + 3} fill={palette.textSecondary} fontSize={9} textAnchor="end">
                        {formatarNumeroRelatorio(valor)}
                      </SvgText>
                    </Fragment>
                  );
                })}
                {grafico.pontos.length > 1 ? <Path d={caminho} fill="none" stroke={cor} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" /> : null}
                {grafico.pontos.map((ponto) => <Circle key={ponto.data} cx={ponto.x} cy={ponto.y} r={grafico.pontos.length > 30 ? 2 : 4} fill={cor} />)}
              </Svg>
            ) : null}
          </View>
          <View style={styles.rotulosGrafico}>
            {marcadores.map((indice) => {
              const ponto = grafico.pontos[indice];
              return ponto ? <Text key={ponto.data} style={[styles.rotuloData, { color: palette.textSecondary }]}>{formatarData(ponto.data)}</Text> : null;
            })}
          </View>
        </>
      ) : (
        <TextoPainel>{peso
          ? 'Registre pelo menos um peso neste período para visualizar a evolução.'
          : 'Não há consumo de calorias registrado neste período.'}</TextoPainel>
      )}
      {peso && grafico.pontos.length === 1 ? <TextoPainel>Um segundo registro de peso permite comparar a evolução.</TextoPainel> : null}
    </View>
  );
}

function CartaoIndicador({ relatorio, indicador }: {
  readonly relatorio: RelatorioConsolidado;
  readonly indicador: (typeof INDICADORES)[number];
}) {
  const { palette } = useTheme();
  const atual = relatorio.atual[indicador.chave];
  const anterior = relatorio.anterior[indicador.chave];
  const comparacao = calcularComparacao(atual, anterior);
  const valor = atual === null
    ? 'Dados insuficientes'
    : formatarNumeroRelatorio(atual) + (indicador.unidade ? ' ' + indicador.unidade : '');

  return (
    <View style={[styles.indicador, { backgroundColor: palette.surface, borderColor: palette.border }]}>
      <View style={styles.tituloIndicador}>
        <indicador.Icon size={18} color={indicador.cor} />
        <Text style={[styles.rotuloIndicador, { color: palette.textSecondary }]}>{indicador.titulo}</Text>
      </View>
      <Text style={[styles.valorIndicador, { color: palette.textPrimary }]}>{valor}</Text>
      <Text style={[styles.comparacao, { color: palette.textSecondary }]}>
        {comparacao === null
          ? 'Sem base no período anterior'
          : (comparacao > 0 ? '+' : '') + formatarNumeroRelatorio(comparacao) + '% vs. período anterior'}
      </Text>
    </View>
  );
}

export default function Relatorios() {
  const { palette } = useTheme();
  const [periodo, setPeriodo] = useState<PeriodoRelatorio>(30);
  const [exportando, setExportando] = useState<'csv' | 'pdf' | null>(null);
  const [erroExportacao, setErroExportacao] = useState(false);
  const consulta = useQuery({
    queryKey: ['fitness', 'relatorio-consolidado', periodo],
    queryFn: () => buscarRelatorioConsolidado(periodo),
    staleTime: 60_000,
  });
  const relatorio = consulta.data;
  const temDados = Boolean(relatorio && (
    relatorio.atual.caloriasMedia > 0 ||
    relatorio.atual.hidratacaoMediaMl > 0 ||
    relatorio.atual.sessoesConcluidas > 0 ||
    relatorio.atual.volumeTotalKg > 0 ||
    relatorio.serie.some((dia) => dia.peso !== null)
  ));
  const pesos = relatorio?.serie.filter((dia) => dia.peso !== null) ?? [];

  const compartilharArquivo = async (uri: string, tipo: 'csv' | 'pdf') => {
    if (!(await Sharing.isAvailableAsync())) throw new Error('O compartilhamento de arquivos não está disponível neste dispositivo.');
    await Sharing.shareAsync(uri, {
      mimeType: tipo === 'csv' ? 'text/csv' : 'application/pdf',
      dialogTitle: tipo === 'csv' ? 'Compartilhar relatório CSV' : 'Compartilhar relatório PDF',
      UTI: tipo === 'csv' ? 'public.comma-separated-values-text' : 'com.adobe.pdf',
    });
  };

  const exportarCsv = async () => {
    if (!relatorio || !temDados) return;
    setExportando('csv');
    setErroExportacao(false);
    try {
      const arquivo = new File(Paths.cache, 'system-fitness-relatorio-' + periodo + '-' + Date.now() + '.csv');
      arquivo.create();
      await arquivo.write(montarCsvRelatorio(relatorio));
      await compartilharArquivo(arquivo.uri, 'csv');
    } catch {
      setErroExportacao(true);
    } finally {
      setExportando(null);
    }
  };

  const exportarPdf = async () => {
    if (!relatorio || !temDados) return;
    setExportando('pdf');
    setErroExportacao(false);
    try {
      const arquivo = await Print.printToFileAsync({ html: montarHtmlRelatorio(relatorio) });
      await compartilharArquivo(arquivo.uri, 'pdf');
    } catch {
      setErroExportacao(true);
    } finally {
      setExportando(null);
    }
  };

  return (
    <PainelMobile>
      <CartaoMobile titulo="Desempenho consolidado">
        <TextoPainel>Dieta, hidratação, peso e treino em um resumo da sua conta.</TextoPainel>
        {relatorio ? <TextoPainel>Período: {formatarData(relatorio.inicio)} a {formatarData(relatorio.fim)}</TextoPainel> : null}
        <View style={styles.periodos}>
          {PERIODOS.map((item) => {
            const selecionado = periodo === item.dias;
            return (
              <Pressable
                key={item.dias}
                accessibilityRole="button"
                accessibilityState={{ selected: selecionado }}
                onPress={() => setPeriodo(item.dias)}
                style={[styles.botaoPeriodo, {
                  backgroundColor: selecionado ? palette.primary : palette.surface,
                  borderColor: selecionado ? palette.primaryPressed : palette.border,
                }]}
              >
                <Text style={[styles.textoPeriodo, { color: selecionado ? palette.primaryContent : palette.textSecondary }]}>{item.titulo}</Text>
              </Pressable>
            );
          })}
        </View>
      </CartaoMobile>

      {consulta.isLoading ? <ActivityIndicator accessibilityLabel="Carregando relatório" color={palette.primaryPressed} /> : null}
      {consulta.isError ? (
        <CartaoMobile titulo="Não foi possível gerar o relatório">
          <AuthMessage alert>O servidor pode estar iniciando. Aguarde um pouco e tente novamente.</AuthMessage>
          <AuthButton label="Tentar novamente" secondary busy={consulta.isFetching} onPress={() => { void consulta.refetch(); }} />
        </CartaoMobile>
      ) : null}
      {relatorio && !temDados ? (
        <CartaoMobile titulo="Sem dados neste período">
          <TextoPainel>Registre refeições, água, peso ou sessões de treino para formar comparações.</TextoPainel>
          <AuthButton label="Abrir Dieta" secondary onPress={() => router.navigate('/dieta')} />
          <AuthButton label="Abrir Evolução" secondary onPress={() => router.navigate('/evolucao')} />
          <AuthButton label="Abrir Treinos" secondary onPress={() => router.navigate('/treinos')} />
        </CartaoMobile>
      ) : null}

      {relatorio && temDados ? (
        <>
          <CartaoMobile titulo="Indicadores do período">
            <View style={styles.gradeIndicadores}>
              {INDICADORES.map((indicador) => <CartaoIndicador key={indicador.chave} relatorio={relatorio} indicador={indicador} />)}
            </View>
          </CartaoMobile>
          <CartaoMobile titulo="Calorias por dia">
            <TextoPainel>Consumo diário · últimos {periodo} dias</TextoPainel>
            <GraficoLinhaRelatorio dias={relatorio.serie} periodo={periodo} />
          </CartaoMobile>
          <CartaoMobile titulo="Evolução do peso">
            {pesos.length >= 2
              ? <GraficoLinhaRelatorio dias={relatorio.serie} periodo={periodo} peso />
              : <TextoPainel>{pesos.length === 1
                ? 'Registre mais um peso neste período para formar o gráfico.'
                : 'Registre pesos durante este período para visualizar a evolução.'}</TextoPainel>}
          </CartaoMobile>
          <CartaoMobile titulo="Volume por grupo muscular">
            {relatorio.volumePorGrupo.length ? [...relatorio.volumePorGrupo]
              .sort((a, b) => b.volumeKg - a.volumeKg)
              .map((grupo) => (
                <View key={grupo.grupoMuscular} style={[styles.linhaVolume, { borderColor: palette.border }]}>
                  <Text style={[styles.nomeGrupo, { color: palette.textPrimary }]}>{grupo.grupoMuscular}</Text>
                  <Text style={[styles.valorVolume, { color: palette.textSecondary }]}>{formatarNumeroRelatorio(grupo.volumeKg)} kg</Text>
                </View>
              ))
              : <TextoPainel>Conclua séries com carga para calcular o volume por grupo muscular.</TextoPainel>}
          </CartaoMobile>
          <CartaoMobile titulo="Exportar relatório">
            <TextoPainel>Compartilhe uma planilha CSV ou um relatório em PDF do período selecionado.</TextoPainel>
            <AuthButton label={exportando === 'csv' ? 'Preparando CSV…' : 'Exportar CSV'} secondary busy={exportando === 'csv'}
              disabled={exportando !== null} onPress={() => { void exportarCsv(); }} />
            <AuthButton label={exportando === 'pdf' ? 'Preparando PDF…' : 'Exportar PDF'} secondary busy={exportando === 'pdf'}
              disabled={exportando !== null} onPress={() => { void exportarPdf(); }} />
            {erroExportacao ? <AuthMessage alert>Não foi possível preparar o arquivo. Tente novamente.</AuthMessage> : null}
          </CartaoMobile>
        </>
      ) : null}
    </PainelMobile>
  );
}

const styles = StyleSheet.create({
  periodos: { flexDirection: 'row', gap: spacing.sm },
  botaoPeriodo: { flex: 1, minHeight: 42, borderWidth: 1, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  textoPeriodo: { fontSize: 13, fontWeight: '700' },
  gradeIndicadores: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  indicador: { width: '48%', flexGrow: 1, minHeight: 126, borderWidth: 1, borderRadius: 15, padding: spacing.md, justifyContent: 'space-between', gap: spacing.sm },
  tituloIndicador: { minHeight: 34, flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  rotuloIndicador: { flex: 1, fontSize: 12, fontWeight: '600' },
  valorIndicador: { fontSize: 18, fontWeight: '800' },
  comparacao: { fontSize: 10, lineHeight: 15 },
  blocoGrafico: { gap: spacing.xs },
  rotulosGrafico: { flexDirection: 'row', justifyContent: 'space-between', marginLeft: 40, marginRight: spacing.xs },
  rotuloData: { fontSize: 10, fontWeight: '600' },
  linhaVolume: { minHeight: 46, borderBottomWidth: StyleSheet.hairlineWidth, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  nomeGrupo: { flex: 1, fontSize: 14, fontWeight: '600' },
  valorVolume: { fontSize: 14, fontWeight: '700' },
});
