import { apiClient, ApiError } from './api';

const ROTA_FOTO_PERFIL = '/usuarios/me/foto';

export const fotoPerfilQueryKey = (usuarioId: number) => ['perfil', 'foto', usuarioId] as const;

export async function buscarFotoPerfil(): Promise<string | null> {
  try {
    const response = await apiClient.get<unknown>(ROTA_FOTO_PERFIL);
    if (response.status === 204 || response.data == null) return null;

    const data = response.data;
    if (data && typeof data === 'object' && 'src' in data && typeof data.src === 'string' &&
        /^data:image\/(?:jpeg|png);base64,[A-Za-z0-9+/]+={0,2}$/.test(data.src)) {
      return data.src;
    }

    throw new ApiError('O servidor retornou uma foto de perfil inválida.', 502, 'INVALID_PROFILE_PHOTO_RESPONSE', 'GET', ROTA_FOTO_PERFIL);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

export async function salvarFotoPerfil(uri: string): Promise<void> {
  if (!uri.trim()) {
    throw new ApiError('Selecione uma foto antes de salvar.', 400, 'PROFILE_PHOTO_REQUIRED', 'PUT', ROTA_FOTO_PERFIL);
  }

  const formData = new FormData();
  formData.append('foto', { uri, name: 'foto-perfil.jpg', type: 'image/jpeg' } as unknown as Blob);
  await apiClient.put(ROTA_FOTO_PERFIL, formData, { timeout: 75_000 });
}

export async function removerFotoPerfil(): Promise<void> {
  await apiClient.delete(ROTA_FOTO_PERFIL);
}
