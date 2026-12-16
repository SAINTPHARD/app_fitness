import AsyncStorage from '@react-native-async-storage/async-storage';
import { appConfig } from '../config/environment';
import { chavesMetas, metasCampos, perfilCompleto } from '../features/onboarding/model';
import type { Metas, Metricas, Preferencias } from '../features/onboarding/model';
import type { CurrentUser } from '../types/auth';
import { ApiError, apiClient } from './api';
import { parseCurrentUser } from './auth';

const METAS_PATH = '/usuarios/me/metas';
const METRICAS_PATH = '/usuarios/me/metricas';
export const metasQueryKey = ['perfil', 'metas'] as const;
export type MetasPerfil = Record<keyof Metas, number | null>;

function chavePreferencias(usuarioId: number): string {
  return `system-fitness.onboarding.v1:${appConfig.apiUrl}:${usuarioId}`;
}

export async function buscarPesoAlvo(usuarioId: number): Promise<number | null> {
  const armazenado = await AsyncStorage.getItem(chavePreferencias(usuarioId));
  if (!armazenado) return null;
  try {
    const preferencias: unknown = JSON.parse(armazenado);
    if (!preferencias || typeof preferencias !== 'object' || !('pesoAlvo' in preferencias)) return null;
    const pesoAlvo = preferencias.pesoAlvo;
    return typeof pesoAlvo === 'number' && Number.isFinite(pesoAlvo) && pesoAlvo >= 20 && pesoAlvo <= 300
      ? pesoAlvo : null;
  } catch {
    return null;
  }
}

export async function salvarPesoAlvo(usuarioId: number, pesoAlvo: number | null): Promise<void> {
  if (pesoAlvo !== null && (!Number.isFinite(pesoAlvo) || pesoAlvo < 20 || pesoAlvo > 300)) {
    throw new Error('O peso-meta deve ficar entre 20 e 300 kg.');
  }
  const chave = chavePreferencias(usuarioId);
  const armazenado = await AsyncStorage.getItem(chave);
  let preferencias: Partial<Preferencias> = {};
  if (armazenado) {
    try {
      const valor: unknown = JSON.parse(armazenado);
      if (valor && typeof valor === 'object') preferencias = valor as Partial<Preferencias>;
    } catch {
      preferencias = {};
    }
  }
  await AsyncStorage.setItem(chave, JSON.stringify({ ...preferencias, pesoAlvo }));
}

export async function atualizarMetricasPerfil(metricas: Metricas): Promise<CurrentUser> {
  const { data } = await apiClient.put<unknown>(METRICAS_PATH, metricas);
  return parseCurrentUser(data, 'PUT', METRICAS_PATH);
}

function parseMetas(data: unknown, method: 'GET' | 'PUT'): MetasPerfil {
  if (!data || typeof data !== 'object' || !chavesMetas.every((campo) => campo in data)) {
    throw new ApiError('O servidor retornou metas inválidas.', null, 'INVALID_GOALS_RESPONSE', method, METAS_PATH);
  }
  const valores = data as Record<string, unknown>;
  return Object.fromEntries(chavesMetas.map((campo) => {
    const valor = valores[campo];
    const { min, max } = metasCampos[campo];
    return [campo, typeof valor === 'number' && Number.isInteger(valor) && valor >= min && valor <= max ? valor : null];
  })) as MetasPerfil;
}

export async function buscarMetas({ signal }: { signal?: AbortSignal } = {}): Promise<MetasPerfil> {
  const { data } = await apiClient.get<unknown>(METAS_PATH, { signal });
  return parseMetas(data, 'GET');
}

export async function atualizarMetas(metas: Metas): Promise<MetasPerfil> {
  const { data } = await apiClient.put<unknown>(METAS_PATH, metas);
  return parseMetas(data, 'PUT');
}

export async function salvarOnboarding({ usuarioId, metricas, preferencias, metas }: {
  usuarioId: number;
  metricas: Metricas;
  preferencias: Preferencias;
  metas: Metas | null;
}): Promise<{ perfil: CurrentUser; metas: MetasPerfil | null }> {
  const { session } = apiClient;
  const generation = session.generation;
  const chave = chavePreferencias(usuarioId);
  try {
    await AsyncStorage.setItem(chave, JSON.stringify(preferencias));
  } catch {
    throw new Error('Não foi possível guardar suas preferências neste dispositivo. Tente novamente.');
  }
  session.assertCurrent(generation);

  // O objetivo salvo nas métricas é o sinal de conclusão. Grave essa etapa por último.
  let metasSalvas: MetasPerfil | null = null;
  if (metas) {
    const { data } = await apiClient.put<unknown>(METAS_PATH, metas);
    session.assertCurrent(generation);
    metasSalvas = parseMetas(data, 'PUT');
    if (chavesMetas.some((campo) => metasSalvas?.[campo] !== metas[campo])) {
      throw new ApiError('O servidor não confirmou as metas.', null, 'UNCONFIRMED_GOALS', 'PUT', METAS_PATH);
    }
  }
  const { data } = await apiClient.put<unknown>(METRICAS_PATH, metricas);
  session.assertCurrent(generation);
  const perfil = parseCurrentUser(data, 'PUT', METRICAS_PATH);
  if (perfil.id !== usuarioId || !perfilCompleto(perfil) ||
      !Object.entries(metricas).every(([campo, valor]) => perfil.metricas?.[campo as keyof Metricas] === valor)) {
    throw new ApiError('O servidor não confirmou os dados do perfil.', null, 'UNCONFIRMED_METRICS', 'PUT', METRICAS_PATH);
  }
  return { perfil, metas: metasSalvas };
}
