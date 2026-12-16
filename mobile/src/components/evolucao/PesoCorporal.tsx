import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { AuthButton, AuthField, AuthMessage } from '../auth/AuthScreen';
import { CartaoMobile, TextoPainel } from '../dashboard/PainelMobile';
import { useTheme } from '../../contexts/ThemeContext';
import { dataPesoParaCampo, dataPesoParaISO, formatarDataPeso, validarPeso } from '../../features/evolucao/weight';
import { ApiError } from '../../services/api';
import { atualizarPeso, dataLocalISO, evolucaoQueryKey, removerPeso, salvarPeso } from '../../services/fitness';
import type { PesoDia } from '../../services/fitness';
import { radii, spacing, touchTarget } from '../../theme/tokens';

interface PesoCorporalProps {
  readonly registros: readonly PesoDia[];
  readonly carregando: boolean;
  readonly erroHistorico: boolean;
}

interface FormularioPeso {
  readonly id: number | null;
  readonly data: string;
  readonly peso: number;
}

function hojeFormatado(): string {
  return dataPesoParaCampo(dataLocalISO());
}

function mensagemDaApi(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback;
}

export function PesoCorporal({ registros, carregando, erroHistorico }: PesoCorporalProps) {
  const { palette } = useTheme();
  const queryClient = useQueryClient();
  const [data, setData] = useState(hojeFormatado);
  const [peso, setPeso] = useState('');
  const [editandoId, setEditandoId] = useState<number | null>(null);
  const [historicoCompleto, setHistoricoCompleto] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [erroExclusao, setErroExclusao] = useState<string | null>(null);
  const [sucesso, setSucesso] = useState<string | null>(null);

  const atualizarHistorico = () => Promise.all([
    queryClient.invalidateQueries({ queryKey: evolucaoQueryKey }),
    queryClient.invalidateQueries({ queryKey: ['fitness', 'relatorio'] }),
  ]);

  const salvar = useMutation({
    mutationFn: (formulario: FormularioPeso) => formulario.id === null
      ? salvarPeso(formulario.data, formulario.peso)
      : atualizarPeso(formulario.id, formulario.data, formulario.peso),
    onSuccess: async (_resultado, formulario) => {
      cancelarEdicao();
      setSucesso(formulario.id === null ? 'Peso registrado no histórico.' : 'Registro de peso atualizado.');
      await atualizarHistorico();
    },
    onError: (error) => { setErro(mensagemDaApi(error, 'Não foi possível salvar o peso.')); setSucesso(null); },
  });

  const excluir = useMutation({
    mutationFn: removerPeso,
    onSuccess: async (_resultado, id) => {
      if (editandoId === id) cancelarEdicao();
      setErro(null);
      setErroExclusao(null);
      setSucesso('Registro de peso removido.');
      await atualizarHistorico();
    },
    onError: (error) => { setErroExclusao(mensagemDaApi(error, 'Não foi possível remover o registro de peso.')); setSucesso(null); },
  });

  const pesos = [...registros].sort((a, b) => b.data.localeCompare(a.data) || b.id - a.id);

  function cancelarEdicao() {
    setData(hojeFormatado());
    setPeso('');
    setEditandoId(null);
    setErro(null);
    setSucesso(null);
  }

  function gravar(dataISO: string, valor: number) {
    setErro(null);
    setSucesso(null);
    salvar.mutate({ id: editandoId, data: dataISO, peso: valor });
  }

  function salvarFormulario() {
    const dataISO = dataPesoParaISO(data);
    if (!dataISO) {
      setErro('Informe uma data válida no formato DD/MM/AAAA.');
      setSucesso(null);
      return;
    }
    const resultado = validarPeso(peso);
    if (resultado.valor === null) {
      setErro(resultado.erro);
      setSucesso(null);
      return;
    }
    setErro(null);
    setSucesso(null);
    const valor = resultado.valor;
    if (valor === null) return;

    const existente = editandoId === null ? pesos.find((registro) => registro.data === dataISO) : undefined;
    if (existente) {
      Alert.alert('Já existe um peso nesta data', `Deseja substituir o registro de ${dataPesoParaCampo(dataISO)}?`, [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Substituir', onPress: () => gravar(dataISO, valor) },
      ]);
      return;
    }
    gravar(dataISO, valor);
  }

  function iniciarEdicao(registro: PesoDia) {
    setData(dataPesoParaCampo(registro.data));
    setPeso(String(registro.peso));
    setEditandoId(registro.id);
    setErro(null);
    setSucesso(null);
  }

  function confirmarRemocao(registro: PesoDia) {
    setErroExclusao(null);
    setSucesso(null);
    Alert.alert('Remover registro de peso?', `O peso de ${dataPesoParaCampo(registro.data)} será removido do histórico.`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Remover', style: 'destructive', onPress: () => excluir.mutate(registro.id) },
    ]);
  }

  return <>
    <CartaoMobile titulo="Registrar peso">
      <AuthField label="Data do peso (DD/MM/AAAA)" value={data} onChangeText={(value) => { setData(formatarDataPeso(value)); setErro(null); setSucesso(null); }}
        keyboardType="number-pad" inputMode="numeric" placeholder="DD/MM/AAAA" maxLength={10} />
      <AuthField label="Peso atual (kg)" value={peso} onChangeText={(value) => { setPeso(value); setErro(null); setSucesso(null); }} keyboardType="decimal-pad" inputMode="decimal" placeholder="Ex.: 80,5" />
      {erro ? <AuthMessage alert>{erro}</AuthMessage> : null}
      {sucesso ? <AuthMessage>{sucesso}</AuthMessage> : null}
      <AuthButton label={editandoId === null ? 'Salvar peso' : 'Atualizar peso'} onPress={salvarFormulario} busy={salvar.isPending} />
      {editandoId !== null ? <AuthButton label="Cancelar edição" secondary onPress={cancelarEdicao} disabled={salvar.isPending} /> : null}
    </CartaoMobile>

    <CartaoMobile titulo="Histórico de peso">
      {carregando ? <TextoPainel>Carregando histórico…</TextoPainel> : null}
      {erroHistorico ? <AuthMessage alert>Não foi possível carregar o histórico de peso.</AuthMessage> : null}
      {!carregando && !erroHistorico && pesos.length === 0 ? <TextoPainel>Os registros de peso salvos aparecerão aqui.</TextoPainel> : null}
      {pesos.slice(0, historicoCompleto ? undefined : 5).map((registro) => <View key={registro.id} style={[styles.registro, { borderColor: palette.border }]}>
        <View style={styles.detalhes}>
          <Text style={[styles.dataRegistro, { color: palette.textPrimary }]}>{dataPesoParaCampo(registro.data)}</Text>
          <Text style={[styles.valorRegistro, { color: palette.textSecondary }]}>{registro.peso.toLocaleString('pt-BR')} kg</Text>
        </View>
        <View style={styles.acoes}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Editar peso de ${dataPesoParaCampo(registro.data)}`}
            disabled={salvar.isPending || excluir.isPending} onPress={() => iniciarEdicao(registro)} style={[styles.acao, { borderColor: palette.border }]}>
            <Text style={[styles.acaoTexto, { color: palette.primaryPressed }]}>Editar</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={`Remover peso de ${dataPesoParaCampo(registro.data)}`}
            disabled={excluir.isPending || salvar.isPending} onPress={() => confirmarRemocao(registro)} style={[styles.acao, { borderColor: palette.border }]}>
            <Text style={[styles.acaoTexto, { color: palette.textSecondary }]}>{excluir.isPending ? 'Removendo…' : 'Remover'}</Text>
          </Pressable>
        </View>
      </View>)}
      {pesos.length > 5 ? <AuthButton label={historicoCompleto ? 'Mostrar menos' : `Ver todos (${pesos.length})`} secondary
        onPress={() => setHistoricoCompleto((mostrar) => !mostrar)} /> : null}
      {erroExclusao ? <AuthMessage alert>{erroExclusao}</AuthMessage> : null}
    </CartaoMobile>
  </>;
}

const styles = StyleSheet.create({
  registro: { borderBottomWidth: StyleSheet.hairlineWidth, paddingBottom: spacing.sm, gap: spacing.xs },
  detalhes: { minHeight: 40, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  dataRegistro: { fontSize: 15, fontWeight: '700' },
  valorRegistro: { fontSize: 15, fontWeight: '600' },
  acoes: { flexDirection: 'row', gap: spacing.sm },
  acao: { ...touchTarget, minWidth: 92, paddingHorizontal: spacing.md, borderWidth: 1, borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center' },
  acaoTexto: { fontSize: 14, fontWeight: '600' },
});
