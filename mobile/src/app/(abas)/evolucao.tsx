import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { AuthButton, AuthMessage } from '../../components/auth/AuthScreen';
import { CartaoMobile, PainelMobile, TextoPainel } from '../../components/dashboard/PainelMobile';
import { GraficoPeso } from '../../components/evolucao/GraficoPeso';
import { FotosProgresso } from '../../components/evolucao/FotosProgresso';
import { MedidasCorporais } from '../../components/evolucao/MedidasCorporais';
import { PesoCorporal } from '../../components/evolucao/PesoCorporal';
import { useTheme } from '../../contexts/ThemeContext';
import { buscarEvolucao, dataLocalISO, evolucaoQueryKey } from '../../services/fitness';
import { filtrarPesosDoPeriodo, type PeriodoGraficoPeso } from '../../features/evolucao/chart';
import { spacing } from '../../theme/tokens';

function exibirData(value: string): string {
  const [ano, mes, dia] = value.split('-');
  return ano && mes && dia ? `${dia}/${mes}/${ano}` : value;
}

export default function Evolucao() {
  const { palette } = useTheme();
  const historico = useQuery({ queryKey: evolucaoQueryKey, queryFn: buscarEvolucao });
  const [periodoGrafico, setPeriodoGrafico] = useState<PeriodoGraficoPeso>(30);

  const pesos = useMemo(() => [...(historico.data?.pesos ?? [])].sort((a, b) => b.data.localeCompare(a.data)), [historico.data?.pesos]);
  const pesoMaisRecente = pesos[0];
  const pesoAnterior = pesos[1];
  const variacaoPeso = pesoMaisRecente && pesoAnterior ? pesoMaisRecente.peso - pesoAnterior.peso : null;
  const serieGraficoPeso = useMemo(
    () => filtrarPesosDoPeriodo(pesos, periodoGrafico, dataLocalISO()),
    [pesos, periodoGrafico],
  );
  return <PainelMobile>
    <CartaoMobile titulo="Seu progresso">
      {historico.isLoading ? <ActivityIndicator color={palette.primaryPressed} /> : null}
      {historico.isError ? <><AuthMessage alert>Não foi possível carregar seu histórico de evolução.</AuthMessage><AuthButton label="Tentar novamente" secondary disabled={historico.isFetching} onPress={() => void historico.refetch()} /></> : null}
      {pesoMaisRecente ? <>
        <View style={styles.destaque}><Text style={[styles.destaqueValor, { color: palette.textPrimary }]}>{pesoMaisRecente.peso.toLocaleString('pt-BR')} kg</Text>
          <Text style={[styles.destaqueLegenda, { color: palette.textSecondary }]}>Último peso · {exibirData(pesoMaisRecente.data)}</Text></View>
        {variacaoPeso !== null ? <TextoPainel>Variação desde o registro anterior: {variacaoPeso > 0 ? '+' : ''}{variacaoPeso.toLocaleString('pt-BR')} kg</TextoPainel> : <TextoPainel>Registre mais um peso para acompanhar sua variação.</TextoPainel>}
      </> : !historico.isLoading && !historico.isError ? <TextoPainel>Seu histórico de peso aparecerá aqui quando você registrar a primeira medição.</TextoPainel> : null}
    </CartaoMobile>

    <CartaoMobile titulo="Evolução do peso">
      <View style={styles.periodos}>
        {([{ dias: 7, rotulo: '7 dias' }, { dias: 30, rotulo: '30 dias' }] as const).map((item) => {
          const selecionado = item.dias === periodoGrafico;
          return <Pressable key={item.dias} accessibilityRole="button" accessibilityState={{ selected: selecionado }}
            onPress={() => setPeriodoGrafico(item.dias)} style={[styles.botaoPeriodo, {
              borderColor: selecionado ? palette.primaryPressed : palette.border,
              backgroundColor: selecionado ? palette.primary : palette.surface,
            }]}>
            <Text style={[styles.textoPeriodo, { color: selecionado ? palette.primaryContent : palette.textSecondary }]}>{item.rotulo}</Text>
          </Pressable>;
        })}
      </View>
      {historico.isLoading ? <ActivityIndicator color={palette.primaryPressed} />
        : historico.isError ? <TextoPainel>O gráfico será exibido quando o histórico puder ser carregado.</TextoPainel>
          : <GraficoPeso pesos={serieGraficoPeso} periodo={periodoGrafico} />}
    </CartaoMobile>

    <PesoCorporal registros={pesos} carregando={historico.isLoading} erroHistorico={historico.isError} />

    <MedidasCorporais registros={historico.data?.medidas ?? []} carregando={historico.isLoading} erroHistorico={historico.isError} />
    <FotosProgresso />
  </PainelMobile>;
}

const styles = StyleSheet.create({
  destaque: { gap: spacing.xs }, destaqueValor: { fontSize: 30, fontWeight: '700' }, destaqueLegenda: { fontSize: 14 },
  periodos: { flexDirection: 'row', gap: spacing.sm },
  botaoPeriodo: { minHeight: 44, minWidth: 92, paddingHorizontal: spacing.md, borderWidth: 1, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  textoPeriodo: { fontSize: 14, fontWeight: '700' },
});
