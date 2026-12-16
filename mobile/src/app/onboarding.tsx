import { useRef, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AuthButton, AuthField, AuthMessage, AuthScreen } from '../components/auth/AuthScreen';
import { DatePickerField } from '../components/auth/DatePickerField';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { useCurrentUser } from '../hooks/useCurrentUser';
import { atividades, calcularImc, chavesMetas, dias, metasCampos, metasValidas, objetivos, prepararPerfil, sugerirMetas, validarEtapa } from '../features/onboarding/model';
import type { Dia, Metas, Rascunho } from '../features/onboarding/model';
import { ApiError } from '../services/api';
import { authErrorMessage, currentUserQueryKey } from '../services/auth';
import { buscarMetas, metasQueryKey, salvarOnboarding } from '../services/profile';

const titulos = ['Qual é seu objetivo?', 'Como é sua rotina?', 'Seus dados pessoais', 'Revise suas métricas'] as const;
const inicio: Rascunho = {
  objetivo: null, atividade: null, diasTreino: [], sexo: null, nascimento: '', pais: '', altura: '', peso: '', pesoAlvo: '',
};

function Escolha({ label, selected, disabled, onPress }: {
  label: string; selected: boolean; disabled: boolean; onPress: () => void;
}) {
  const { palette } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected, disabled }} disabled={disabled} onPress={onPress}
      style={[styles.escolha, {
        borderColor: selected ? palette.primaryPressed : palette.textSecondary,
        backgroundColor: selected ? palette.primary : palette.surface,
      }]}>
      <Text style={{ color: selected ? palette.primaryContent : palette.textPrimary, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
}

export default function Onboarding() {
  const { signOut } = useAuth();
  const { palette } = useTheme();
  const queryClient = useQueryClient();
  const { data: usuario } = useCurrentUser();
  const [etapa, setEtapa] = useState(0);
  const [dados, setDados] = useState<Rascunho>(inicio);
  const [ajustes, setAjustes] = useState<Partial<Record<keyof Metas, string>>>({});
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const submetendo = useRef(false);
  const ultima = etapa === titulos.length - 1;
  const metasAtuais = useQuery({ queryKey: metasQueryKey, queryFn: buscarMetas, enabled: ultima && Boolean(usuario) });
  const perfil = ultima ? prepararPerfil(dados) : null;
  const sugeridas = perfil ? sugerirMetas(perfil.metricas, perfil.preferencias.nivelAtividade) : null;

  function mudar<K extends keyof Rascunho>(chave: K, valor: Rascunho[K]) {
    setDados((anterior) => ({ ...anterior, [chave]: valor }));
    setErro(null);
  }

  function alternarDia(dia: Dia) {
    mudar('diasTreino', dados.diasTreino.includes(dia) ? dados.diasTreino.filter((item) => item !== dia) : [...dados.diasTreino, dia]);
  }

  function valorMeta(campo: keyof Metas): string {
    const inicial = metasAtuais.data?.[campo] ?? sugeridas?.[campo];
    return ajustes[campo] ?? (inicial === undefined ? '' : String(inicial));
  }

  async function proximo(semMetas = false) {
    if (submetendo.current) return;
    const invalidacao = validarEtapa(etapa, dados);
    setErro(invalidacao);
    if (invalidacao) return;
    Keyboard.dismiss();
    if (!ultima) {
      setEtapa(etapa + 1);
      return;
    }
    if (!perfil || !usuario || !metasAtuais.data) return;
    const metas = semMetas ? null : Object.fromEntries(chavesMetas.map((campo) => {
      const texto = valorMeta(campo).trim();
      return [campo, /^\d+$/.test(texto) ? Number(texto) : NaN];
    })) as Metas;
    if (metas && !metasValidas(metas)) {
      setErro('Preencha cada meta com um número inteiro dentro do intervalo indicado.');
      return;
    }

    submetendo.current = true;
    setSalvando(true);
    try {
      await queryClient.cancelQueries({ queryKey: currentUserQueryKey });
      const resultado = await salvarOnboarding({ usuarioId: usuario.id, ...perfil, metas });
      if (resultado.metas) queryClient.setQueryData(metasQueryKey, resultado.metas);
      queryClient.setQueryData(currentUserQueryKey, resultado.perfil);
    } catch (falha) {
      if (falha instanceof ApiError && falha.status === 400) setErro('O servidor recusou os dados. Confira as métricas e metas.');
      else if (falha instanceof ApiError) setErro(authErrorMessage(falha, 'profile'));
      else setErro(falha instanceof Error ? falha.message : 'Não foi possível salvar. Tente novamente.');
    } finally {
      submetendo.current = false;
      setSalvando(false);
    }
  }

  return (
    <AuthScreen key={etapa} title={titulos[etapa] ?? titulos[0]} description={`Etapa ${etapa + 1} de ${titulos.length}`}>
      <View accessibilityRole="progressbar" accessibilityLabel="Progresso da configuração do perfil"
        accessibilityValue={{ min: 0, max: titulos.length, now: etapa + 1 }}
        style={[styles.trilha, { backgroundColor: palette.border }]}>
        <View style={{ flex: etapa + 1, backgroundColor: palette.primary }} />
        {ultima ? null : <View style={{ flex: titulos.length - etapa - 1 }} />}
      </View>
      {etapa === 0 && (Object.keys(objetivos) as (keyof typeof objetivos)[]).map((valor) => (
        <Escolha key={valor} label={objetivos[valor]} selected={dados.objetivo === valor} disabled={salvando} onPress={() => mudar('objetivo', valor)} />
      ))}
      {etapa === 1 ? <>
        {(Object.keys(atividades) as (keyof typeof atividades)[]).map((valor) => (
          <Escolha key={valor} label={atividades[valor]} selected={dados.atividade === valor} disabled={salvando} onPress={() => mudar('atividade', valor)} />
        ))}
        <AuthMessage>Dias em que pretende treinar (opcional)</AuthMessage>
        <View style={styles.opcoes}>
          {dias.map((dia) => <Escolha key={dia} label={dia} selected={dados.diasTreino.includes(dia)} disabled={salvando} onPress={() => alternarDia(dia)} />)}
        </View>
      </> : null}
      {etapa === 2 ? <>
        <AuthMessage>Sexo utilizado na estimativa nutricional</AuthMessage>
        <View style={styles.opcoes}>
          <Escolha label="Feminino" selected={dados.sexo === 'F'} disabled={salvando} onPress={() => mudar('sexo', 'F')} />
          <Escolha label="Masculino" selected={dados.sexo === 'M'} disabled={salvando} onPress={() => mudar('sexo', 'M')} />
        </View>
        <DatePickerField label="Data de nascimento" value={dados.nascimento} onChange={(v) => mudar('nascimento', v)} disabled={salvando} />
        <AuthField label="País (opcional)" autoCapitalize="words" maxLength={80} value={dados.pais} onChangeText={(v) => mudar('pais', v)} />
      </> : null}
      {ultima ? <>
        {metasAtuais.isFetching && !metasAtuais.data ? <AuthMessage>Carregando suas metas…</AuthMessage> : null}
        <AuthField label="Altura (cm)" keyboardType="decimal-pad" showSoftInputOnFocus value={dados.altura} onChangeText={(v) => mudar('altura', v)} editable={!salvando} />
        <AuthField label="Peso atual (kg)" keyboardType="decimal-pad" showSoftInputOnFocus value={dados.peso} onChangeText={(v) => mudar('peso', v)} editable={!salvando} />
        <AuthField label="Peso-alvo (kg, opcional)" keyboardType="decimal-pad" showSoftInputOnFocus value={dados.pesoAlvo} onChangeText={(v) => mudar('pesoAlvo', v)} editable={!salvando} />
        {perfil ? <AuthMessage>IMC estimado {calcularImc(perfil.metricas.peso, perfil.metricas.altura).toFixed(1).replace('.', ',')}</AuthMessage> : null}
        {metasAtuais.data && perfil ? <>
          <AuthMessage>Revise as metas diárias antes de salvar. Os valores sugeridos são estimativas.</AuthMessage>
          {chavesMetas.map((campo) => {
            const { rotulo, min, max } = metasCampos[campo];
            return <AuthField key={campo} label={`${rotulo}, de ${min} a ${max}`} inputMode="numeric" editable={!salvando}
              value={valorMeta(campo)} onChangeText={(v) => { setErro(null); setAjustes((anterior) => ({ ...anterior, [campo]: v })); }} />;
          })}
        </> : null}
        {!metasAtuais.data && (metasAtuais.isError || metasAtuais.isPaused) ? <>
          <AuthMessage alert>Não foi possível consultar suas metas. Verifique a conexão e tente novamente.</AuthMessage>
          <AuthButton label="Tentar consultar metas" secondary disabled={metasAtuais.isFetching} onPress={() => void metasAtuais.refetch()} />
        </> : null}
      </> : null}
      {erro ? <AuthMessage alert>{erro}</AuthMessage> : null}
      <AuthButton label={salvando ? 'Salvando…' : ultima ? 'Salvar e começar' : 'Continuar'} busy={salvando}
        disabled={ultima && !metasAtuais.data} onPress={() => void proximo()} />
      {ultima && perfil && !sugeridas && metasAtuais.data ? (
        <AuthButton label="Salvar perfil sem alterar metas" secondary disabled={salvando} onPress={() => void proximo(true)} />
      ) : null}
      {etapa > 0 ? <AuthButton label="Voltar" secondary disabled={salvando} onPress={() => { setErro(null); setEtapa(etapa - 1); }} /> : (
        <AuthButton label="Sair da conta" secondary onPress={() => void signOut()} />
      )}
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  trilha: { flexDirection: 'row', height: 6, overflow: 'hidden', borderRadius: 999 },
  opcoes: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  escolha: { borderWidth: 1, minHeight: 44, minWidth: 44, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, justifyContent: 'center' },
});
