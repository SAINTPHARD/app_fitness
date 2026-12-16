import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Alert, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { AuthButton, AuthField, AuthMessage } from '../auth/AuthScreen';
import { CartaoMobile, TextoPainel } from '../dashboard/PainelMobile';
import { useTheme } from '../../contexts/ThemeContext';
import { base64EmBytes, dataFotoParaISO, formatarDataFoto, MAX_FOTO_BYTES } from '../../features/evolucao/photos';
import {
  buscarFotosProgresso,
  buscarImagemFoto,
  dataLocalISO,
  fotoImagemQueryKey,
  fotosProgressoQueryKey,
  removerFotoProgresso,
  salvarFotoProgresso,
  type FotoPose,
  type FotoProgresso,
} from '../../services/fitness';
import { ApiError } from '../../services/api';
import { radii, spacing, touchTarget } from '../../theme/tokens';

const LIMITE_FOTOS = 6;
const POSES: readonly { readonly value: FotoPose; readonly label: string }[] = [
  { value: 'FRENTE', label: 'Frente' },
  { value: 'COSTAS', label: 'Costas' },
  { value: 'LADO', label: 'Lado' },
];

interface FotoPreparada {
  readonly uri: string;
  readonly src: string;
}

function mensagemErro(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback;
}

function dataExibicao(value: string): string {
  const [ano, mes, dia] = value.split('-');
  return ano && mes && dia ? `${dia}/${mes}/${ano}` : value;
}

export function FotosProgresso() {
  const { palette } = useTheme();
  const client = useQueryClient();
  const fotosQuery = useQuery({
    queryKey: fotosProgressoQueryKey,
    queryFn: buscarFotosProgresso,
    retry: (failureCount, error) => failureCount < 1 && error instanceof ApiError && error.status === null,
  });
  const [dataFoto, setDataFoto] = useState(() => formatarDataFoto(dataLocalISO().split('-').reverse().join('')));
  const [pose, setPose] = useState<FotoPose>('FRENTE');
  const [descricao, setDescricao] = useState('');
  const [fotoPreparada, setFotoPreparada] = useState<FotoPreparada | null>(null);
  const [preparandoFoto, setPreparandoFoto] = useState(false);
  const [erroFoto, setErroFoto] = useState<string | null>(null);
  const [idRemovendo, setIdRemovendo] = useState<number | null>(null);
  const fotos = [...(fotosQuery.data ?? [])].sort((a, b) => b.data.localeCompare(a.data) || b.id - a.id);

  const salvar = useMutation({
    mutationFn: salvarFotoProgresso,
    onSuccess: async () => {
      setFotoPreparada(null);
      setDescricao('');
      setPose('FRENTE');
      setDataFoto(formatarDataFoto(dataLocalISO().split('-').reverse().join('')));
      setErroFoto(null);
      await client.invalidateQueries({ queryKey: fotosProgressoQueryKey, exact: true });
    },
    onError: (error) => setErroFoto(mensagemErro(error, 'Não foi possível salvar a foto. Tente novamente.')),
  });

  const remover = useMutation({
    mutationFn: removerFotoProgresso,
    onMutate: (id) => setIdRemovendo(id),
    onSuccess: async (_result, id) => {
      client.removeQueries({ queryKey: fotoImagemQueryKey(id) });
      await client.invalidateQueries({ queryKey: fotosProgressoQueryKey, exact: true });
    },
    onError: (error) => setErroFoto(mensagemErro(error, 'Não foi possível remover a foto. Tente novamente.')),
    onSettled: () => setIdRemovendo(null),
  });

  async function prepararFoto(uri: string, width: number, height: number) {
    const escala = Math.min(1, 1440 / Math.max(width || 1440, height || 1440));
    const largura = Math.max(1, Math.round((width || 1440) * escala));
    const altura = Math.max(1, Math.round((height || 1440) * escala));
    const editor = ImageManipulator.manipulate(uri, { maxWidth: 1440, maxHeight: 1440 });
    editor.resize({ width: largura, height: altura });
    const imagem = await editor.renderAsync();
    const resultado = await imagem.saveAsync({ format: SaveFormat.JPEG, compress: 0.72, base64: true });
    if (!resultado.base64) throw new Error('Não foi possível preparar a imagem.');
    if (base64EmBytes(resultado.base64) > MAX_FOTO_BYTES) {
      throw new Error('A imagem continua acima do limite de 1,5 MB após a compressão. Escolha outra foto.');
    }
    setFotoPreparada({ uri: resultado.uri, src: `data:image/jpeg;base64,${resultado.base64}` });
    setErroFoto(null);
  }

  async function escolherFoto() {
    if (!dataFotoParaISO(dataFoto)) {
      setErroFoto('Informe uma data válida no formato DD/MM/AAAA antes de selecionar a foto.');
      return;
    }
    if (fotos.length >= LIMITE_FOTOS) {
      setErroFoto(`Você já tem ${LIMITE_FOTOS} fotos. Remova uma para adicionar outra.`);
      return;
    }
    setPreparandoFoto(true);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: false, quality: 1 });
      const asset = result.assets?.[0];
      if (!result.canceled && asset) await prepararFoto(asset.uri, asset.width, asset.height);
    } catch {
      setErroFoto('Não foi possível abrir ou preparar a imagem. Tente novamente.');
    } finally {
      setPreparandoFoto(false);
    }
  }

  async function tirarFoto() {
    if (!dataFotoParaISO(dataFoto)) {
      setErroFoto('Informe uma data válida no formato DD/MM/AAAA antes de tirar a foto.');
      return;
    }
    if (fotos.length >= LIMITE_FOTOS) {
      setErroFoto(`Você já tem ${LIMITE_FOTOS} fotos. Remova uma para adicionar outra.`);
      return;
    }
    setPreparandoFoto(true);
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        setErroFoto('Permita o acesso à câmera para tirar uma foto de progresso.');
        return;
      }
      const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], allowsEditing: false, quality: 1 });
      const asset = result.assets?.[0];
      if (!result.canceled && asset) await prepararFoto(asset.uri, asset.width, asset.height);
    } catch {
      setErroFoto('Não foi possível abrir a câmera ou preparar a imagem. Tente novamente.');
    } finally {
      setPreparandoFoto(false);
    }
  }

  function salvarFoto() {
    const data = dataFotoParaISO(dataFoto);
    if (!data) {
      setErroFoto('Informe uma data válida no formato DD/MM/AAAA.');
      return;
    }
    if (!fotoPreparada) {
      setErroFoto('Selecione ou tire uma foto antes de salvar.');
      return;
    }
    if (fotos.length >= LIMITE_FOTOS) {
      setErroFoto(`Você já tem ${LIMITE_FOTOS} fotos. Remova uma para adicionar outra.`);
      return;
    }
    salvar.mutate({ data, pose, descricao: descricao.trim() || null, src: fotoPreparada.src });
  }

  function confirmarRemocao(foto: FotoProgresso) {
    Alert.alert('Remover foto?', 'A foto será excluída permanentemente da sua evolução.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Remover', style: 'destructive', onPress: () => remover.mutate(foto.id) },
    ]);
  }

  return <CartaoMobile titulo={`Fotos de progresso (${fotos.length}/${LIMITE_FOTOS})`}>
    <TextoPainel>Imagens privadas da sua conta. Escolha uma foto ou use a câmera; ela só será enviada quando você tocar em “Salvar foto”.</TextoPainel>
    <AuthField label="Data da foto (DD/MM/AAAA)" value={dataFoto} onChangeText={(value) => setDataFoto(formatarDataFoto(value))}
      keyboardType="number-pad" inputMode="numeric" placeholder="DD/MM/AAAA" maxLength={10} />
    <Text style={[styles.rotulo, { color: palette.textPrimary }]}>Pose</Text>
    <View style={styles.poses}>
      {POSES.map((item) => {
        const selecionada = item.value === pose;
        return <Pressable key={item.value} accessibilityRole="button" accessibilityState={{ selected: selecionada }}
          onPress={() => setPose(item.value)} style={[styles.pose, {
            backgroundColor: selecionada ? palette.primary : palette.surface,
            borderColor: selecionada ? palette.primaryPressed : palette.border,
          }]}>
          <Text style={{ color: selecionada ? palette.primaryContent : palette.textPrimary, fontWeight: '600' }}>{item.label}</Text>
        </Pressable>;
      })}
    </View>
    <AuthField label="Descrição (opcional)" value={descricao} onChangeText={setDescricao} maxLength={500} placeholder="Ex.: início do acompanhamento" />
    {fotoPreparada ? <View style={[styles.previa, { backgroundColor: palette.background, borderColor: palette.border }]}>
      <Image source={{ uri: fotoPreparada.uri }} style={styles.previaImagem} resizeMode="cover" accessibilityLabel="Prévia da foto selecionada" />
      <Pressable accessibilityRole="button" onPress={() => setFotoPreparada(null)} style={styles.linkBotao}>
        <Text style={[styles.linkTexto, { color: palette.textSecondary }]}>Descartar prévia</Text>
      </Pressable>
    </View> : null}
    {erroFoto ? <AuthMessage alert>{erroFoto}</AuthMessage> : null}
    {salvar.isSuccess ? <AuthMessage>Foto salva na sua evolução privada.</AuthMessage> : null}
    <AuthButton label="Escolher da galeria" secondary onPress={() => void escolherFoto()} busy={preparandoFoto}
      disabled={fotos.length >= LIMITE_FOTOS || fotosQuery.isLoading || fotosQuery.isError || salvar.isPending} />
    <AuthButton label="Tirar foto" secondary onPress={() => void tirarFoto()} disabled={preparandoFoto || fotos.length >= LIMITE_FOTOS || fotosQuery.isLoading || fotosQuery.isError || salvar.isPending} />
    <AuthButton label="Salvar foto" onPress={salvarFoto} busy={salvar.isPending} disabled={!fotoPreparada || preparandoFoto || fotos.length >= LIMITE_FOTOS || fotosQuery.isLoading || fotosQuery.isError} />

    {fotosQuery.isLoading ? <Text style={{ color: palette.textSecondary }}>Carregando fotos…</Text> : null}
    {fotosQuery.isError ? <><AuthMessage alert>Não foi possível carregar suas fotos privadas.</AuthMessage>
      <AuthButton label="Tentar novamente" secondary disabled={fotosQuery.isFetching} onPress={() => void fotosQuery.refetch()} /></> : null}
    {fotos.length === 0 && !fotosQuery.isLoading && !fotosQuery.isError ? <TextoPainel>Você ainda não adicionou fotos de progresso.</TextoPainel> : null}
    {fotos.length > 0 ? <View style={styles.grade}>
      {fotos.map((foto) => <FotoPrivada key={foto.id} foto={foto} removendo={idRemovendo === foto.id}
        disabled={idRemovendo !== null || remover.isPending} onRemover={() => confirmarRemocao(foto)} />)}
    </View> : null}
  </CartaoMobile>;
}

function FotoPrivada({ foto, removendo, disabled, onRemover }: {
  readonly foto: FotoProgresso;
  readonly removendo: boolean;
  readonly disabled: boolean;
  readonly onRemover: () => void;
}) {
  const { palette } = useTheme();
  const imagem = useQuery({
    queryKey: fotoImagemQueryKey(foto.id),
    queryFn: () => buscarImagemFoto(foto.id),
    staleTime: 5 * 60_000,
    retry: (failureCount, error) => failureCount < 1 && error instanceof ApiError && error.status === null,
  });
  const pose = POSES.find((item) => item.value === foto.pose)?.label ?? foto.pose;
  return <View style={[styles.itemFoto, { backgroundColor: palette.background, borderColor: palette.border }]}>
    {imagem.data ? <Image source={{ uri: imagem.data }} style={styles.foto} resizeMode="cover" accessibilityLabel={`Foto de progresso, pose ${pose}, ${dataExibicao(foto.data)}`} />
      : imagem.isLoading ? <View style={[styles.imagemVazia, { backgroundColor: palette.border }]}><Text style={{ color: palette.textSecondary }}>Carregando…</Text></View>
        : <View style={[styles.imagemVazia, { backgroundColor: palette.border }]}><Text style={{ color: palette.textSecondary, textAlign: 'center' }}>Imagem indisponível</Text>
          <Pressable accessibilityRole="button" onPress={() => void imagem.refetch()}><Text style={[styles.linkTexto, { color: palette.primaryPressed }]}>Tentar novamente</Text></Pressable></View>}
    <Text style={[styles.metaFoto, { color: palette.textPrimary }]}>{dataExibicao(foto.data)} · {pose}</Text>
    {foto.descricao ? <Text style={[styles.descricaoFoto, { color: palette.textSecondary }]}>{foto.descricao}</Text> : null}
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: disabled || removendo }} disabled={disabled || removendo}
      onPress={onRemover} style={[styles.linkBotao, { opacity: disabled && !removendo ? 0.55 : 1 }]}>
      <Text style={[styles.linkTexto, { color: palette.textSecondary }]}>{removendo ? 'Removendo…' : 'Remover foto'}</Text>
    </Pressable>
  </View>;
}

const styles = StyleSheet.create({
  rotulo: { fontSize: 14, fontWeight: '600' },
  poses: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  pose: { ...touchTarget, minWidth: 88, paddingHorizontal: spacing.md, borderWidth: 1, borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center' },
  previa: { borderWidth: 1, borderRadius: radii.lg, padding: spacing.sm, gap: spacing.sm, alignItems: 'center' },
  previaImagem: { width: '100%', height: 260, borderRadius: radii.md },
  linkBotao: { ...touchTarget, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.sm },
  linkTexto: { fontSize: 14, fontWeight: '600', textAlign: 'center' },
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  itemFoto: { width: '48%', flexGrow: 1, flexBasis: 145, borderWidth: 1, borderRadius: radii.lg, padding: spacing.sm, gap: spacing.xs },
  foto: { width: '100%', aspectRatio: 0.74, borderRadius: radii.md, backgroundColor: '#e5e7eb' },
  imagemVazia: { width: '100%', aspectRatio: 0.74, borderRadius: radii.md, alignItems: 'center', justifyContent: 'center', padding: spacing.sm, gap: spacing.sm },
  metaFoto: { fontSize: 13, fontWeight: '700' },
  descricaoFoto: { fontSize: 13, lineHeight: 18 },
});
