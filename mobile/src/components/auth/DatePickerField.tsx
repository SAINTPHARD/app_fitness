import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, X } from 'lucide-react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { radii, spacing, touchTarget, typography } from '../../theme/tokens';

interface DatePickerFieldProps {
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly disabled?: boolean;
}

const nomesMeses = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const diasSemana = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

function parseData(valor: string): Date | null {
  const partes = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(valor);
  if (!partes) return null;
  const dia = Number(partes[1]);
  const mes = Number(partes[2]);
  const ano = Number(partes[3]);
  const data = new Date(ano, mes - 1, dia);
  return data.getFullYear() === ano && data.getMonth() === mes - 1 && data.getDate() === dia ? data : null;
}

function formatarData(data: Date): string {
  const dia = String(data.getDate()).padStart(2, '0');
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  return `${dia}/${mes}/${data.getFullYear()}`;
}

function inicioDoMes(data: Date): Date {
  return new Date(data.getFullYear(), data.getMonth(), 1);
}

export function DatePickerField({ label, value, onChange, disabled = false }: DatePickerFieldProps) {
  const { palette } = useTheme();
  const hoje = useMemo(() => new Date(), []);
  const dataMinima = useMemo(() => new Date(hoje.getFullYear() - 120, hoje.getMonth(), hoje.getDate()), [hoje]);
  const [aberto, setAberto] = useState(false);
  const [selecionandoAno, setSelecionandoAno] = useState(false);
  const [mesVisivel, setMesVisivel] = useState(() => inicioDoMes(parseData(value) ?? new Date(hoje.getFullYear() - 25, hoje.getMonth(), 1)));
  const dataSelecionada = parseData(value);

  function abrirSeletor() {
    setMesVisivel(inicioDoMes(dataSelecionada ?? new Date(hoje.getFullYear() - 25, hoje.getMonth(), 1)));
    setSelecionandoAno(false);
    setAberto(true);
  }

  function alterarMes(incremento: number) {
    setMesVisivel((atual) => new Date(atual.getFullYear(), atual.getMonth() + incremento, 1));
  }

  function selecionarAno(ano: number) {
    setMesVisivel((atual) => new Date(ano, atual.getMonth(), 1));
    setSelecionandoAno(false);
  }

  function selecionarDia(dia: number) {
    const escolhido = new Date(mesVisivel.getFullYear(), mesVisivel.getMonth(), dia);
    if (escolhido > hoje || escolhido < dataMinima) return;
    onChange(formatarData(escolhido));
    setAberto(false);
  }

  const anoAtual = hoje.getFullYear();
  const mesAtualIndex = anoAtual * 12 + hoje.getMonth();
  const mesVisivelIndex = mesVisivel.getFullYear() * 12 + mesVisivel.getMonth();
  const mesMinimoIndex = dataMinima.getFullYear() * 12 + dataMinima.getMonth();
  const primeiroDia = new Date(mesVisivel.getFullYear(), mesVisivel.getMonth(), 1).getDay();
  const totalDias = new Date(mesVisivel.getFullYear(), mesVisivel.getMonth() + 1, 0).getDate();
  const celulas = Array.from({ length: Math.ceil((primeiroDia + totalDias) / 7) * 7 }, (_, indice) => {
    const dia = indice - primeiroDia + 1;
    return dia > 0 && dia <= totalDias ? dia : null;
  });
  const anos = Array.from({ length: 121 }, (_, indice) => anoAtual - indice);

  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: palette.textPrimary }]}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value || 'não selecionada'}`}
        accessibilityHint="Abre o calendário para escolher a data de nascimento"
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={abrirSeletor}
        style={({ pressed }) => [
          styles.input,
          { backgroundColor: palette.background, borderColor: palette.textSecondary, opacity: pressed ? 0.8 : 1 },
        ]}
      >
        <Text style={[styles.value, { color: value ? palette.textPrimary : palette.textSecondary }]}>
          {value || 'Toque para escolher'}
        </Text>
        <CalendarDays size={20} color={palette.textSecondary} aria-hidden />
      </Pressable>

      <Modal visible={aberto} transparent animationType="fade" onRequestClose={() => setAberto(false)}>
        <View style={styles.backdrop}>
          <View accessibilityViewIsModal style={[styles.dialog, { backgroundColor: palette.surface }]}>
            <View style={styles.dialogHeader}>
              <Text accessibilityRole="header" style={[styles.title, { color: palette.textPrimary }]}>Data de nascimento</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Fechar calendário" onPress={() => setAberto(false)} hitSlop={8}>
                <X size={24} color={palette.textSecondary} aria-hidden />
              </Pressable>
            </View>

            {selecionandoAno ? (
              <ScrollView contentContainerStyle={styles.yearGrid} style={styles.yearList}>
                {anos.map((ano) => {
                  const selecionado = ano === mesVisivel.getFullYear();
                  return (
                    <Pressable
                      key={ano}
                      accessibilityRole="button"
                      accessibilityState={{ selected: selecionado }}
                      onPress={() => selecionarAno(ano)}
                      style={[styles.yearCell, { backgroundColor: selecionado ? palette.primary : palette.background }]}
                    >
                      <Text style={{ color: selecionado ? palette.primaryContent : palette.textPrimary, fontWeight: '600' }}>{ano}</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : (
              <>
                <View style={styles.monthHeader}>
                  <Pressable accessibilityRole="button" accessibilityLabel="Mês anterior" disabled={mesVisivelIndex <= mesMinimoIndex}
                    onPress={() => alterarMes(-1)} style={styles.monthButton}>
                    <ChevronLeft size={22} color={palette.textPrimary} aria-hidden />
                  </Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel="Escolher ano" onPress={() => setSelecionandoAno(true)} style={styles.monthTitle}>
                    <Text style={[styles.monthText, { color: palette.textPrimary }]}>{nomesMeses[mesVisivel.getMonth()]} {mesVisivel.getFullYear()}</Text>
                    <ChevronDown size={16} color={palette.textSecondary} aria-hidden />
                  </Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel="Próximo mês" disabled={mesVisivelIndex >= mesAtualIndex}
                    onPress={() => alterarMes(1)} style={styles.monthButton}>
                    <ChevronRight size={22} color={palette.textPrimary} aria-hidden />
                  </Pressable>
                </View>
                <View style={styles.calendarGrid}>
                  {diasSemana.map((dia, indice) => (
                    <View key={`${dia}-${indice}`} style={styles.dayCell}>
                      <Text style={[styles.weekday, { color: palette.textSecondary }]}>{dia}</Text>
                    </View>
                  ))}
                  {celulas.map((dia, indice) => {
                    if (dia === null) return <View key={`vazio-${indice}`} style={styles.dayCell} />;
                    const data = new Date(mesVisivel.getFullYear(), mesVisivel.getMonth(), dia);
                    const desabilitado = data > hoje || data < dataMinima;
                    const selecionado = dataSelecionada?.getFullYear() === data.getFullYear() &&
                      dataSelecionada.getMonth() === data.getMonth() && dataSelecionada.getDate() === dia;
                    return (
                      <Pressable
                        key={`${mesVisivel.getFullYear()}-${mesVisivel.getMonth()}-${dia}`}
                        accessibilityRole="button"
                        accessibilityLabel={`${dia} de ${nomesMeses[mesVisivel.getMonth()]} de ${mesVisivel.getFullYear()}`}
                        accessibilityState={{ disabled: desabilitado, selected: selecionado }}
                        disabled={desabilitado}
                        onPress={() => selecionarDia(dia)}
                        style={[styles.dayCell, { backgroundColor: selecionado ? palette.primary : 'transparent' }]}
                      >
                        <Text style={{ color: desabilitado ? palette.border : selecionado ? palette.primaryContent : palette.textPrimary }}>{dia}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            )}

            <Pressable accessibilityRole="button" onPress={() => setAberto(false)} style={[styles.cancelButton, { borderColor: palette.border }]}>
              <Text style={{ color: palette.textPrimary, fontWeight: '600' }}>Cancelar</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.sm },
  label: { fontSize: typography.size.sm, fontWeight: typography.weight.semibold },
  input: { ...touchTarget, borderWidth: 1, borderRadius: radii.md, paddingHorizontal: spacing.md, paddingVertical: spacing.md,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  value: { fontSize: typography.size.base },
  backdrop: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.5)', justifyContent: 'center', alignItems: 'center', padding: spacing.lg },
  dialog: { width: '100%', maxWidth: 420, maxHeight: '88%', borderRadius: radii.xl, padding: spacing.base, gap: spacing.md },
  dialogHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: typography.size.lg, fontWeight: typography.weight.bold },
  monthHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  monthButton: { ...touchTarget, alignItems: 'center', justifyContent: 'center' },
  monthTitle: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.sm },
  monthText: { fontSize: typography.size.base, fontWeight: typography.weight.semibold },
  calendarGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  dayCell: { width: '14.2857%', aspectRatio: 1, alignItems: 'center', justifyContent: 'center', borderRadius: radii.pill },
  weekday: { fontSize: typography.size.xs, fontWeight: typography.weight.semibold },
  yearList: { maxHeight: 420 },
  yearGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  yearCell: { width: '23%', minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radii.md },
  cancelButton: { ...touchTarget, borderWidth: 1, borderRadius: radii.md, alignItems: 'center', justifyContent: 'center' },
});
