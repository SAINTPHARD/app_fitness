import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { ScrollViewInstance } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { dataLocalISO } from '../../services/fitness';
import { spacing } from '../../theme/tokens';

const DIAS = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];

function converterData(data: string): Date {
  const [ano = 1970, mes = 1, dia = 1] = data.split('-').map(Number);
  return new Date(ano, mes - 1, dia, 12);
}

function formatarData(data: Date): string {
  return dataLocalISO(data);
}

function deslocarData(data: string, quantidade: number): string {
  const proxima = converterData(data);
  proxima.setDate(proxima.getDate() + quantidade);
  return formatarData(proxima);
}

export function formatarDataDieta(data: string): string {
  return converterData(data).toLocaleDateString('pt-BR', {
    weekday: 'long', day: 'numeric', month: 'long',
  });
}

export function CalendarioSemanal({ dataSelecionada, aoSelecionar }: {
  dataSelecionada: string;
  aoSelecionar: (data: string) => void;
}) {
  const { palette } = useTheme();
  const listaDias = useRef<ScrollViewInstance | null>(null);
  const [larguraLista, setLarguraLista] = useState(0);
  const hoje = dataLocalISO();
  const dias = useMemo(() => {
    const referencia = converterData(dataSelecionada);
    const inicio = new Date(referencia);
    inicio.setDate(referencia.getDate() - referencia.getDay());

    return DIAS.map((rotulo, indice) => {
      const data = new Date(inicio);
      data.setDate(inicio.getDate() + indice);
      return { rotulo, data: formatarData(data), numero: data.getDate() };
    });
  }, [dataSelecionada]);

  useEffect(() => {
    const indiceSelecionado = dias.findIndex((dia) => dia.data === dataSelecionada);
    if (indiceSelecionado < 0 || larguraLista <= 0) return;
    const larguraDia = 58;
    const deslocamento = Math.max(0, indiceSelecionado * larguraDia - (larguraLista - larguraDia) / 2);
    listaDias.current?.scrollTo({ x: deslocamento, animated: false });
  }, [dataSelecionada, dias, larguraLista]);

  const corDestaque = palette.primaryPressed;

  return <View style={[styles.cartao, { backgroundColor: palette.surface, borderColor: palette.border }]}>
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Semana anterior"
      hitSlop={8}
      onPress={() => aoSelecionar(deslocarData(dataSelecionada, -7))}
      style={({ pressed }) => [styles.seta, pressed && styles.pressionado]}
    >
      <Text style={[styles.textoSeta, { color: palette.textSecondary }]}>‹</Text>
    </Pressable>

    <ScrollView ref={listaDias} horizontal showsHorizontalScrollIndicator={false} onLayout={(event) => setLarguraLista(event.nativeEvent.layout.width)} contentContainerStyle={styles.dias} style={styles.listaDias}>
      {dias.map((dia) => {
        const selecionado = dia.data === dataSelecionada;
        const ehHoje = dia.data === hoje;
        return <Pressable
          key={dia.data}
          accessibilityRole="tab"
          accessibilityState={{ selected: selecionado }}
          accessibilityLabel={`${dia.rotulo}, ${dia.numero}${ehHoje ? ', hoje' : ''}`}
          onPress={() => aoSelecionar(dia.data)}
          style={({ pressed }) => [
            styles.dia,
            selecionado && { backgroundColor: corDestaque },
            !selecionado && pressed && { backgroundColor: palette.background },
          ]}
        >
          <Text style={[styles.rotuloDia, { color: selecionado ? palette.primaryContent : palette.textSecondary }]}>{dia.rotulo}</Text>
          <Text style={[styles.numeroDia, { color: selecionado ? palette.primaryContent : palette.textPrimary }]}>{dia.numero}</Text>
          {ehHoje && !selecionado ? <View style={[styles.marcadorHoje, { backgroundColor: corDestaque }]} /> : <View style={styles.reservaMarcador} />}
        </Pressable>;
      })}
    </ScrollView>

    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Próxima semana"
      hitSlop={8}
      onPress={() => aoSelecionar(deslocarData(dataSelecionada, 7))}
      style={({ pressed }) => [styles.seta, pressed && styles.pressionado]}
    >
      <Text style={[styles.textoSeta, { color: palette.textSecondary }]}>›</Text>
    </Pressable>
  </View>;
}

const styles = StyleSheet.create({
  cartao: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 16, paddingHorizontal: 4, paddingVertical: spacing.xs, gap: 1 },
  seta: { width: 28, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
  textoSeta: { fontSize: 28, lineHeight: 32, fontWeight: '500' },
  listaDias: { flex: 1, minWidth: 0 }, dias: { flexDirection: 'row', alignItems: 'stretch', gap: 3 },
  dia: { width: 55, minHeight: 62, alignItems: 'center', justifyContent: 'center', borderRadius: 12, paddingVertical: 7, gap: 3 },
  rotuloDia: { fontSize: 10, fontWeight: '800', letterSpacing: 0.2 },
  numeroDia: { fontSize: 15, fontWeight: '700' },
  marcadorHoje: { width: 4, height: 4, borderRadius: 2 },
  reservaMarcador: { width: 4, height: 4 },
  pressionado: { opacity: 0.72 },
});
