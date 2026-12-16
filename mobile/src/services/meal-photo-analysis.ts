import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import type { ImagePickerAsset } from 'expo-image-picker';
import { ApiError } from './api/error';
import { apiClient } from './api';

export interface AlimentoAnalisadoPrato {
  readonly nome: string;
  readonly quantidade: string;
  readonly calorias: number;
  readonly proteinas: number;
  readonly carboidratos: number;
  readonly gorduras: number;
}

const ROTA_ANALISE_FOTO = '/refeicoes/analisar-foto';

function erroRespostaInvalida(): ApiError {
  return new ApiError('A IA retornou dados inválidos para esta imagem.', 502, 'INVALID_MEAL_PHOTO_RESPONSE', 'POST', ROTA_ANALISE_FOTO);
}

function objeto(value: unknown): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) throw erroRespostaInvalida();
  return value as Record<string, unknown>;
}

function texto(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function nutriente(value: unknown): number {
  const parsed = typeof value === 'number' ? value : Number(value ?? 0);
  if (!Number.isFinite(parsed) || parsed < 0) throw erroRespostaInvalida();
  return parsed;
}

function parseAlimento(value: unknown): AlimentoAnalisadoPrato {
  const item = objeto(value);
  const nome = texto(item.nome);
  const quantidade = texto(item.quantidade);
  if (!nome || !quantidade) throw erroRespostaInvalida();

  return {
    nome,
    quantidade,
    calorias: nutriente(item.calorias),
    proteinas: nutriente(item.proteina ?? item.proteinas),
    carboidratos: nutriente(item.carboidratos),
    gorduras: nutriente(item.gordura ?? item.gorduras),
  };
}

/** Analisa a imagem no endpoint autenticado e normaliza o JSON da entidade Alimento. */
export async function analisarFotoPrato(imageAsset: ImagePickerAsset): Promise<AlimentoAnalisadoPrato[]> {
  if (!imageAsset.uri) {
    throw new ApiError('Selecione uma imagem antes de iniciar a análise.', 400, 'IMAGE_REQUIRED', 'LOCAL', ROTA_ANALISE_FOTO);
  }

  const imagem = ImageManipulator.manipulate(imageAsset.uri, { maxWidth: 1600, maxHeight: 1600 });
  const resultado = await imagem.renderAsync();
  const comprimida = await resultado.saveAsync({ format: SaveFormat.JPEG, compress: 0.7 });

  const formData = new FormData();
  formData.append('foto', {
    uri: comprimida.uri,
    name: 'foto-prato.jpg',
    type: 'image/jpeg',
  } as unknown as Blob);

  const { data } = await apiClient.post<unknown>(ROTA_ANALISE_FOTO, formData, {
    // O Render pode precisar acordar antes de responder. O cliente da API
    // aplica 75 s e deixa o Axios/RN gerar o boundary multipart correto.
    timeout: 75_000,
  });
  if (!Array.isArray(data)) throw erroRespostaInvalida();
  return data.map(parseAlimento);
}
