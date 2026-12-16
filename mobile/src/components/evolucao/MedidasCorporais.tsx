import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { AuthButton, AuthField, AuthMessage } from '../auth/AuthScreen';
import { CartaoMobile, TextoPainel } from '../dashboard/PainelMobile';
import { useTheme } from '../../contexts/ThemeContext';
import { camposMedidasDoRegistro, camposMedidasVazios, MEDIDAS_CAMPOS, validarCamposMedidas } from '../../features/evolucao/measurements';
import type { CamposMedidas, MedidaCampo, ValoresMedidas } from '../../features/evolucao/measurements';
import { ApiError } from '../../services/api';
import { atualizarMedidas, dataLocalISO, evolucaoQueryKey, removerMedida, salvarMedidas } from '../../services/fitness';
import type { MedidasDia } from '../../services/fitness';
import { radii, spacing, touchTarget } from '../../theme/tokens';

interface MedidasCorporaisProps {
  readonly registros: readonly MedidasDia[];
  readonly carregando: boolean;
  readonly erroHistorico: boolean;
}

interface FormularioMedida {
  readonly id: number | null;
  readonly data: string;
  readonly valores: ValoresMedidas;
}

function formatarData(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

function paraDataISO(value: string): string | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  if (!match) return null;
  const dia = Number(match[1]);
  const mes = Number(match[2]);
  const ano = Number(match[3]);
  const date = new Date(Date.UTC(ano, mes - 1, dia));
  if (date.getUTCFullYear() !== ano || date.getUTCMonth() !== mes - 1 || date.getUTCDate() !== dia) return null;
  return `${String(ano).padStart(4, '0')}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}

function dataISOParaCampo(value: string): string {
  const [ano, mes, dia] = value.split('-');
  return ano && mes && dia ? `${dia}/${mes}/${ano}` : '';
}

function erroDaApi(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback;
}

function resumoMedidas(registro: MedidasDia): string {
  return MEDIDAS_CAMPOS
    .filter(({ key }) => registro[key] !== null)
    .map(({ key, label, unit }) => `${label}: ${registro[key]?.toLocaleString('pt-BR')} ${unit}`)
    .join(' · ');
}

export function MedidasCorporais({ registros, carregando, erroHistorico }: MedidasCorporaisProps) {
  const { palette } = useTheme();
  const client = useQueryClient();
  const [campos, setCampos] = useState<CamposMedidas>(camposMedidasVazios);
  const [data, setData] = useState(() => formatarData(dataLocalISO().split('-').reverse().join('')));
  const [editandoId, setEditandoId] = useState<number | null>(null);
  const [medidasLateraisAbertas, setMedidasLateraisAbertas] = useState(false);
  const [historicoCompleto, setHistoricoCompleto] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [sucesso, setSucesso] = useState<string | null>(null);

  const atualizarHistorico = () => client.invalidateQueries({ queryKey: evolucaoQueryKey, exact: true });
  const salvar = useMutation({
    mutationFn: ({ id, data: dataISO, valores }: FormularioMedida) => id === null
      ? salvarMedidas(dataISO, valores)
      : atualizarMedidas(id, dataISO, valores),
    onSuccess: async (_resultado, formulario) => {
      setCampos(camposMedidasVazios());
      setData(formatarData(dataLocalISO().split('-').reverse().join('')));
      setEditandoId(null);
      setErro(null);
      setSucesso(formulario.id === null ? 'Medidas salvas no histórico.' : 'Registro de medidas atualizado.');
      await atualizarHistorico();
    },
    onError: (error) => { setSucesso(null); setErro(erroDaApi(error, 'Não foi possível salvar as medidas.')); },
  });
  const excluir = useMutation({
    mutationFn: removerMedida,
    onSuccess: async (_resultado, id) => {
      if (editandoId === id) cancelarEdicao();
      setErro(null);
      setSucesso('Registro de medidas removido.');
      await atualizarHistorico();
    },
    onError: (error) => { setSucesso(null); setErro(erroDaApi(error, 'Não foi possível remover as medidas.')); },
  });

  const medidas = [...registros].sort((a, b) => b.data.localeCompare(a.data) || b.id - a.id);
  const laterais = MEDIDAS_CAMPOS.filter(({ group }) => group === 'lateral');
  const principais = MEDIDAS_CAMPOS.filter(({ group }) => group === 'principal');
  const registroMaisRecente = medidas[0];
  const quantidadeAtual = registroMaisRecente
    ? MEDIDAS_CAMPOS.filter(({ key }) => registroMaisRecente[key] !== null).length
    : 0;

  function alterarCampo(key: MedidaCampo, value: string) {
    setCampos((current) => ({ ...current, [key]: value }));
    setErro(null);
    setSucesso(null);
  }

  function salvarFormulario() {
    const dataISO = paraDataISO(data);
    if (!dataISO) {
      setErro('Informe uma data válida no formato DD/MM/AAAA.');
      setSucesso(null);
      return;
    }
    const resultado = validarCamposMedidas(campos);
    if (!resultado.valores) {
      setErro(resultado.erro);
      setSucesso(null);
      return;
    }
    setErro(null);
    setSucesso(null);
    salvar.mutate({ id: editandoId, data: dataISO, valores: resultado.valores });
  }

  function iniciarEdicao(registro: MedidasDia) {
    setCampos(camposMedidasDoRegistro(registro));
    setData(formatarData(dataISOParaCampo(registro.data).replace(/\D/g, '')));
    setEditandoId(registro.id);
    setMedidasLateraisAbertas(laterais.some(({ key }) => registro[key] !== null));
    setErro(null);
    setSucesso(null);
  }

  function cancelarEdicao() {
    setCampos(camposMedidasVazios());
    setData(formatarData(dataLocalISO().split('-').reverse().join('')));
    setEditandoId(null);
    setErro(null);
    setSucesso(null);
  }

  function confirmarRemocao(registro: MedidasDia) {
    Alert.alert('Remover registro?', `As medidas de ${dataISOParaCampo(registro.data)} serão excluídas do histórico.`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Remover', style: 'destructive', onPress: () => excluir.mutate(registro.id) },
    ]);
  }

  function renderCampos(lista: readonly (typeof MEDIDAS_CAMPOS)[number][]) {
    return <View style={styles.gradeCampos}>
      {lista.map(({ key, label, unit }) => <View key={key} style={styles.campo}>
        <AuthField label={`${label} (${unit})`} value={campos[key]} onChangeText={(value) => alterarCampo(key, value)}
          keyboardType="decimal-pad" inputMode="decimal" placeholder="Opcional" maxLength={6} />
      </View>)}
    </View>;
  }

  return <>
    <CartaoMobile titulo="Medidas corporais">
      {registroMaisRecente ? <TextoPainel>Último registro · {dataISOParaCampo(registroMaisRecente.data)} · {quantidadeAtual} medidas preenchidas</TextoPainel>
        : <TextoPainel>Registre circunferências e percentual de gordura para acompanhar as mudanças do corpo.</TextoPainel>}
      <AuthField label="Data do registro (DD/MM/AAAA)" value={data} onChangeText={(value) => setData(formatarData(value))}
        keyboardType="number-pad" inputMode="numeric" placeholder="DD/MM/AAAA" maxLength={10} />
      <Text style={[styles.subtitulo, { color: palette.textPrimary }]}>Medidas principais</Text>
      {renderCampos(principais)}
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: medidasLateraisAbertas }}
        onPress={() => setMedidasLateraisAbertas((abertas) => !abertas)} style={styles.expandir}>
        <Text style={[styles.expandirTexto, { color: palette.primaryPressed }]}>
          {medidasLateraisAbertas ? '− Ocultar medidas por lado' : '+ Adicionar medidas por lado'}
        </Text>
      </Pressable>
      {medidasLateraisAbertas ? <>
        <TextoPainel>Use campos separados quando quiser acompanhar diferenças entre os lados.</TextoPainel>
        {renderCampos(laterais)}
      </> : null}
      {erro ? <AuthMessage alert>{erro}</AuthMessage> : null}
      {sucesso ? <AuthMessage>{sucesso}</AuthMessage> : null}
      <AuthButton label={editandoId === null ? 'Salvar medidas' : 'Atualizar registro'} onPress={salvarFormulario} busy={salvar.isPending} />
      {editandoId !== null ? <AuthButton label="Cancelar edição" secondary onPress={cancelarEdicao} disabled={salvar.isPending} /> : null}
    </CartaoMobile>

    <CartaoMobile titulo="Histórico de medidas">
      {carregando ? <TextoPainel>Carregando histórico…</TextoPainel> : null}
      {erroHistorico ? <AuthMessage alert>Não foi possível carregar o histórico de medidas.</AuthMessage> : null}
      {!carregando && !erroHistorico && medidas.length === 0 ? <TextoPainel>Os registros salvos aparecerão aqui.</TextoPainel> : null}
      {medidas.slice(0, historicoCompleto ? undefined : 5).map((registro) => <View key={registro.id} style={[styles.registro, { borderColor: palette.border }]}>
        <Text style={[styles.dataRegistro, { color: palette.textPrimary }]}>{dataISOParaCampo(registro.data)}</Text>
        <Text style={[styles.resumoRegistro, { color: palette.textSecondary }]}>{resumoMedidas(registro)}</Text>
        <View style={styles.acoesRegistro}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Editar medidas de ${dataISOParaCampo(registro.data)}`}
            disabled={salvar.isPending || excluir.isPending} onPress={() => iniciarEdicao(registro)} style={[styles.acao, { borderColor: palette.border }]}>
            <Text style={[styles.acaoTexto, { color: palette.primaryPressed }]}>Editar</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={`Remover medidas de ${dataISOParaCampo(registro.data)}`}
            disabled={excluir.isPending || salvar.isPending} onPress={() => confirmarRemocao(registro)} style={[styles.acao, { borderColor: palette.border }]}>
            <Text style={[styles.acaoTexto, { color: palette.textSecondary }]}>{excluir.isPending ? 'Removendo…' : 'Remover'}</Text>
          </Pressable>
        </View>
      </View>)}
      {medidas.length > 5 ? <AuthButton label={historicoCompleto ? 'Mostrar menos' : `Ver todos (${medidas.length})`} secondary
        onPress={() => setHistoricoCompleto((mostrar) => !mostrar)} /> : null}
    </CartaoMobile>
  </>;
}

const styles = StyleSheet.create({
  subtitulo: { fontSize: 16, fontWeight: '700' },
  gradeCampos: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  campo: { width: '47%', flexGrow: 1, flexBasis: 140 },
  expandir: { ...touchTarget, alignItems: 'flex-start', justifyContent: 'center' },
  expandirTexto: { fontSize: 15, fontWeight: '700' },
  registro: { borderBottomWidth: StyleSheet.hairlineWidth, paddingBottom: spacing.md, gap: spacing.xs },
  dataRegistro: { fontSize: 15, fontWeight: '700' },
  resumoRegistro: { fontSize: 14, lineHeight: 20 },
  acoesRegistro: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs },
  acao: { ...touchTarget, minWidth: 92, paddingHorizontal: spacing.md, borderWidth: 1, borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center' },
  acaoTexto: { fontSize: 14, fontWeight: '600' },
});
