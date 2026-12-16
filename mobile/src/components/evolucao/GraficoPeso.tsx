import { Fragment, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import { useTheme } from '../../contexts/ThemeContext';
import type { PesoDia } from '../../services/fitness';
import type { PeriodoGraficoPeso } from '../../features/evolucao/chart';
import { spacing } from '../../theme/tokens';

const ALTURA_GRAFICO = 184;
const ESQUERDA = 42;
const DIREITA_PADDING = 10;
const TOPO = 14;
const BASE = 148;

function formatarDataCurta(data: string): string {
  const [, mes, dia] = data.split('-');
  return mes && dia ? `${dia}/${mes}` : data;
}

function formatarPeso(valor: number): string {
  return valor.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
}

export function GraficoPeso({ pesos, periodo }: { pesos: readonly PesoDia[]; periodo: PeriodoGraficoPeso }) {
  const { palette } = useTheme();
  const [largura, setLargura] = useState(0);
  const valores = pesos.map((item) => item.peso).filter(Number.isFinite);
  const menor = Math.min(...valores);
  const maior = Math.max(...valores);
  const margem = Math.max((maior - menor) * 0.18, 0.5);
  const minimo = valores.length ? menor - margem : 0;
  const maximo = valores.length ? maior + margem : 1;
  const faixa = Math.max(maximo - minimo, 1);
  const direita = Math.max(ESQUERDA + 1, largura - DIREITA_PADDING);
  const primeiroDia = pesos[0]?.data;
  const ultimoDia = pesos[pesos.length - 1]?.data;
  const inicio = primeiroDia ? new Date(`${primeiroDia}T12:00:00`).getTime() : 0;
  const fim = ultimoDia ? new Date(`${ultimoDia}T12:00:00`).getTime() : 0;
  const pontos = pesos.map((item) => {
    const instante = new Date(`${item.data}T12:00:00`).getTime();
    const x = pesos.length <= 1 || fim <= inicio
      ? (ESQUERDA + direita) / 2
      : ESQUERDA + ((instante - inicio) / (fim - inicio)) * (direita - ESQUERDA);
    const y = BASE - ((item.peso - minimo) / faixa) * (BASE - TOPO);
    return { ...item, x, y };
  });
  const caminho = pontos.map((ponto, indice) => `${indice === 0 ? 'M' : 'L'} ${ponto.x} ${ponto.y}`).join(' ');
  const descricao = `Gráfico de evolução do peso nos últimos ${periodo} dias: ${pesos.map((item) => `${formatarDataCurta(item.data)}, ${formatarPeso(item.peso)} quilos`).join('; ')}.`;

  return <View style={styles.conteudo}>
    {pesos.length > 0 ? <View accessible accessibilityRole="image" accessibilityLabel={descricao} onLayout={(event) => setLargura(event.nativeEvent.layout.width)}>
      {largura > 0 ? <Svg width={largura} height={ALTURA_GRAFICO}>
        {[0, 0.5, 1].map((fracao) => {
          const y = BASE - (BASE - TOPO) * fracao;
          const valor = minimo + faixa * fracao;
          return <Fragment key={fracao}>
            <Line x1={ESQUERDA} x2={direita} y1={y} y2={y} stroke={palette.border} strokeWidth={1} strokeDasharray="3 4" />
            <SvgText x={ESQUERDA - 6} y={y + 3} fill={palette.textSecondary} fontSize={10} textAnchor="end">{formatarPeso(valor)}</SvgText>
          </Fragment>;
        })}
        {pontos.length > 1 ? <Path d={caminho} fill="none" stroke={palette.primaryPressed} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" /> : null}
        {pontos.map((ponto) => <Circle key={ponto.id} cx={ponto.x} cy={ponto.y} r={5} fill={palette.primaryPressed} />)}
      </Svg> : null}
      <View style={styles.rotulos}>
        <Text style={[styles.rotulo, { color: palette.textSecondary }]}>{primeiroDia ? formatarDataCurta(primeiroDia) : ''}</Text>
        {pesos.length > 1 ? <Text style={[styles.rotulo, { color: palette.textSecondary }]}>{formatarDataCurta(ultimoDia ?? '')}</Text> : null}
      </View>
    </View> : null}
    {pesos.length === 0 ? <Text style={[styles.vazio, { color: palette.textSecondary }]}>Nenhum peso registrado nos últimos {periodo} dias.</Text> : null}
    {pesos.length === 1 ? <Text style={[styles.vazio, { color: palette.textSecondary }]}>Registre mais um peso neste período para visualizar a linha de evolução.</Text> : null}
    {pesos.length > 1 ? <Text style={[styles.legenda, { color: palette.textSecondary }]}>Peso corporal · kg</Text> : null}
  </View>;
}

const styles = StyleSheet.create({
  conteudo: { gap: spacing.xs },
  rotulos: { flexDirection: 'row', justifyContent: 'space-between', marginLeft: ESQUERDA - 2, marginRight: DIREITA_PADDING },
  rotulo: { fontSize: 11, fontWeight: '600' },
  vazio: { lineHeight: 21, textAlign: 'center', paddingVertical: spacing.md },
  legenda: { fontSize: 12, textAlign: 'center' },
});
