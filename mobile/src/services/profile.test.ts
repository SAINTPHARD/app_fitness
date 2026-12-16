import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiClient } from './api';
import { salvarOnboarding } from './profile';

jest.mock('./api', () => ({
  ...jest.requireActual('./api/error'),
  apiClient: { put: jest.fn(), session: { generation: 1, assertCurrent: jest.fn() } },
}));

const dados = {
  usuarioId: 7,
  metricas: { peso: 75.5, altura: 180, idade: 30, sexo: 'M', objetivo: 'MANTER' } as const,
  preferencias: { nivelAtividade: 'LEVE' as const, diasTreino: [], pais: 'Brasil', pesoAlvo: null },
  metas: { calorias: 2100, proteinas: 150, carboidratos: 220, gorduras: 70, aguaMl: 2600 },
};

beforeEach(() => jest.mocked(apiClient.put).mockReset());

it('confirma as metas antes de completar o perfil e guarda preferências por conta', async () => {
  jest.mocked(apiClient.put)
    .mockResolvedValueOnce({ data: dados.metas })
    .mockResolvedValueOnce({ data: { ...dados.metricas, id: 7, email: 'teste@example.test' } });

  await expect(salvarOnboarding(dados)).resolves.toMatchObject({ perfil: { id: 7, metricas: dados.metricas }, metas: dados.metas });
  expect(apiClient.put).toHaveBeenNthCalledWith(1, '/usuarios/me/metas', dados.metas);
  expect(apiClient.put).toHaveBeenNthCalledWith(2, '/usuarios/me/metricas', dados.metricas);
  expect(AsyncStorage.setItem).toHaveBeenCalledWith(expect.stringMatching(/:7$/), JSON.stringify(dados.preferencias));
});

it('preserva a etapa de onboarding se o servidor recusar as metas', async () => {
  const erro = new Error('Falha ao salvar');
  jest.mocked(apiClient.put).mockRejectedValueOnce(erro);
  await expect(salvarOnboarding(dados)).rejects.toBe(erro);
  expect(apiClient.put).toHaveBeenCalledTimes(1);
});

it('sinaliza uma resposta que não confirmou as métricas enviadas', async () => {
  jest.mocked(apiClient.put).mockResolvedValueOnce({ data: { ...dados.metricas, objetivo: null, id: 7, email: 'teste@example.test' } });
  await expect(salvarOnboarding({ ...dados, metas: null })).rejects.toMatchObject({ code: 'UNCONFIRMED_METRICS' });
});
