import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';
import { useTheme } from '../../contexts/ThemeContext';
import { semanticColors } from '../../theme/palettes';
import { spacing } from '../../theme/tokens';

type TotaisMacros = { proteinas: number; carboidratos: number; gorduras: number };

const RAIO = 54;
const CENTRO = 84;
const CIRCUNFERENCIA = 2 * Math.PI * RAIO;
const MACROS: { chave: keyof TotaisMacros; rotulo: string; cor: string }[] = [
  { chave: 'proteinas', rotulo: 'Proteínas', cor: semanticColors.protein },
  { chave: 'carboidratos', rotulo: 'Carboidratos', cor: semanticColors.carbohydrate },
  { chave: 'gorduras', rotulo: 'Gorduras', cor: semanticColors.fat },
];

function formatarGramas(valor: number): string {
  return valor.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

export function DistribuicaoMacronutrientes({ totais }: { totais: TotaisMacros }) {
  const { palette } = useTheme();
  const segmentos = useMemo(() => {
    const valores = MACROS.map((macro) => ({ ...macro, gramas: Math.max(0, Number(totais[macro.chave]) || 0) }));
    const total = valores.reduce((soma, item) => soma + item.gramas, 0);
    const ativos = total > 0 ? valores.filter((item) => item.gramas > 0) : [];
    return {
      total,
      valores: ativos.map((item, indice) => ({
        ...item,
        comprimento: item.gramas / total * CIRCUNFERENCIA,
        deslocamento: ativos.slice(0, indice).reduce((soma, anterior) => soma + anterior.gramas / total * CIRCUNFERENCIA, 0),
      })),
    };
  }, [totais]);

  return <View style={styles.conteudo}>
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={segmentos.total > 0
        ? `Distribuição dos macronutrientes consumidos: ${segmentos.valores.map((item) => `${item.rotulo}, ${formatarGramas(item.gramas)} gramas, ${Math.round(item.gramas / segmentos.total * 100)} por cento`).join('; ')}`
        : 'Nenhum macronutriente registrado nesta data.'}
      style={styles.grafico}
    >
      <Svg width={168} height={168} viewBox="0 0 168 168">
        <G rotation={-90} origin={`${CENTRO}, ${CENTRO}`}>
          <Circle cx={CENTRO} cy={CENTRO} r={RAIO} fill="none" stroke={palette.border} strokeWidth={25} />
          {segmentos.valores.map((item) => {
            return <Circle
              key={item.chave}
              cx={CENTRO}
              cy={CENTRO}
              r={RAIO}
              fill="none"
              stroke={item.cor}
              strokeWidth={25}
              strokeDasharray={[item.comprimento, CIRCUNFERENCIA - item.comprimento]}
              strokeDashoffset={-item.deslocamento}
            />;
          })}
        </G>
      </Svg>
      <View pointerEvents="none" style={styles.centroGrafico}>
        <Text style={[styles.total, { color: palette.textPrimary }]}>{formatarGramas(segmentos.total)}g</Text>
        <Text style={[styles.legendaCentro, { color: palette.textSecondary }]}>consumidos</Text>
      </View>
    </View>

    {segmentos.valores.length > 0 ? <View style={styles.legenda}>
      {segmentos.valores.map((item) => <View key={item.chave} style={styles.itemLegenda}>
        <View style={[styles.ponto, { backgroundColor: item.cor }]} />
        <Text style={[styles.nomeMacro, { color: palette.textPrimary }]}>{item.rotulo}</Text>
        <Text style={[styles.valorMacro, { color: palette.textSecondary }]}>
          {formatarGramas(item.gramas)}g · {Math.round(item.gramas / segmentos.total * 100)}%
        </Text>
      </View>)}
    </View> : <Text style={[styles.vazio, { color: palette.textSecondary }]}>Registre alimentos nesta data para ver a distribuição dos macros.</Text>}
  </View>;
}

const styles = StyleSheet.create({
  conteudo: { alignItems: 'center', gap: spacing.md },
  grafico: { width: 168, height: 168, alignItems: 'center', justifyContent: 'center' },
  centroGrafico: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  total: { fontSize: 18, fontWeight: '800' },
  legendaCentro: { fontSize: 11, marginTop: 2 },
  legenda: { width: '100%', gap: spacing.sm },
  itemLegenda: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  ponto: { width: 10, height: 10, borderRadius: 5 },
  nomeMacro: { flex: 1, fontSize: 13, fontWeight: '600' },
  valorMacro: { fontSize: 13, fontVariant: ['tabular-nums'] },
  vazio: { textAlign: 'center', lineHeight: 20 },
});
