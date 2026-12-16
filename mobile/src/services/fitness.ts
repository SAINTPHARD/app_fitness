import { apiClient } from './api';
import { bytesParaBase64 } from '../features/evolucao/photos';
import { MEDIDAS_CAMPOS } from '../features/evolucao/measurements';
import type { ValoresMedidas } from '../features/evolucao/measurements';
import { parseRelatorioConsolidado } from '../features/relatorios/report';
import type { PeriodoRelatorio, RelatorioConsolidado } from '../features/relatorios/report';

export interface AlimentoDia {
  readonly id: number;
  readonly nome: string;
  readonly quantidade: string;
  readonly calorias: number;
  readonly proteinas: number;
  readonly carboidratos: number;
  readonly gorduras: number;
}
export type AlimentoEdicao = Pick<AlimentoDia, 'nome' | 'quantidade' | 'calorias' | 'proteinas' | 'carboidratos' | 'gorduras'>;
export interface SugestaoAlimento extends Omit<AlimentoDia, 'id' | 'quantidade'> { readonly porcao: string | null }

export interface RefeicaoDia {
  readonly id: number;
  readonly nome: string;
  readonly data: string;
  readonly horario: string | null;
  readonly status: string;
  readonly alimentos: readonly AlimentoDia[];
  readonly totalCalorias: number;
}

export interface AguaDia {
  readonly id: number;
  readonly quantidadeMl: number;
  readonly diaReferencia: string;
}

export interface ExercicioPlano {
  readonly id: number;
  readonly nome: string;
  readonly series: number | null;
  readonly repeticoes: number | null;
  readonly descricao: string | null;
  readonly grupoMuscular: string | null;
}

export interface TreinoDia {
  readonly id: number;
  readonly nomeTreino: string;
  readonly tipoTreino: string | null;
  readonly diaSemana: string;
  readonly exercicios: readonly ExercicioPlano[];
}
export interface ExercicioCatalogo {
  readonly name: string;
  readonly type: string;
  readonly muscle: string;
  readonly equipment: string;
  readonly difficulty: string;
  readonly instructions: string;
  readonly gifUrl: string;
}

export interface SerieExecucao {
  readonly id: number;
  readonly exercicioId: number;
  readonly nomeExercicio: string | null;
  readonly numeroSerie: number;
  readonly carga: number | null;
  readonly repeticoes: number | null;
  readonly status: string;
  readonly unidadeCarga: string;
  readonly tipo: string;
}

export interface UltimaExecucaoExercicio {
  readonly data: string | null;
  readonly ultimaCarga: number | null;
  readonly ultimasRepeticoes: number | null;
  readonly quantidadeSeries: number | null;
  readonly melhorCarga: number | null;
}

export interface SessaoExecucao {
  readonly id: number;
  readonly treinoId: number;
  readonly data: string;
  readonly status: string;
  readonly horarioInicio: string | null;
  readonly horarioFim: string | null;
  readonly totalSeries: number;
  readonly seriesConcluidas: number;
  readonly series: readonly SerieExecucao[];
}

export interface PesoDia { readonly id: number; readonly data: string; readonly peso: number }
export interface MedidasDia extends ValoresMedidas {
  readonly id: number;
  readonly data: string;
}

export type PeriodoHistoricoDieta = PeriodoRelatorio;
export interface HistoricoDietaDia {
  readonly data: string;
  readonly calorias: number;
  readonly proteinas: number;
  readonly carboidratos: number;
  readonly gorduras: number;
  readonly aguaMl: number;
  readonly peso: number | null;
  readonly macrosDisponiveis: boolean;
  readonly temRegistro: boolean;
}
export interface HistoricoDieta {
  readonly periodoDias: PeriodoHistoricoDieta;
  readonly inicio: string;
  readonly fim: string;
  readonly dias: readonly HistoricoDietaDia[];
  readonly datasMacrosIndisponiveis: readonly string[];
}

export type FotoPose = 'FRENTE' | 'COSTAS' | 'LADO';
export interface FotoProgresso {
  readonly id: number;
  readonly data: string;
  readonly pose: FotoPose;
  readonly descricao: string | null;
}
export interface NovaFotoProgresso {
  readonly data: string;
  readonly pose: FotoPose;
  readonly descricao: string | null;
  readonly src: string;
}

function objeto(value: unknown, recurso: string): Record<string, unknown> {
  if (!value || typeof value !== 'object') throw new Error(`Resposta inválida para ${recurso}.`);
  return value as Record<string, unknown>;
}
function numero(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}
function texto(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}
function lista(value: unknown, recurso: string): unknown[] {
  if (!Array.isArray(value)) throw new Error(`A lista de ${recurso} retornada pela API é inválida.`);
  return value;
}

export function dataLocalISO(date = new Date()): string {
  const ano = date.getFullYear();
  const mes = String(date.getMonth() + 1).padStart(2, '0');
  const dia = String(date.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

export const dietaQueryKey = (data: string) => ['fitness', 'dieta', data] as const;
export const treinosQueryKey = ['fitness', 'treinos'] as const;
export const treinoDiaQueryKey = (dia: string) => ['fitness', 'treino-dia', dia] as const;
export const sessaoQueryKey = (treinoId: number, data: string) => ['fitness', 'sessao', treinoId, data] as const;
export const evolucaoQueryKey = ['fitness', 'evolucao', 'registros'] as const;
export const fotosProgressoQueryKey = ['fitness', 'evolucao', 'fotos'] as const;
export const fotoImagemQueryKey = (id: number) => [...fotosProgressoQueryKey, 'imagem', id] as const;

export async function buscarRelatorioConsolidado(periodoDias: PeriodoRelatorio): Promise<RelatorioConsolidado> {
  const { data } = await apiClient.get<unknown>('/relatorios/consolidado', { params: { dias: periodoDias } });
  return parseRelatorioConsolidado(data, periodoDias);
}

export async function buscarRefeicoes(data: string): Promise<RefeicaoDia[]> {
  const { data: response } = await apiClient.get<unknown>('/refeicoes/dia', { params: { data } });
  return lista(response, 'refeições').map(parseRefeicao);
}

export async function buscarAgua(data: string): Promise<AguaDia[]> {
  const { data: response } = await apiClient.get<unknown>('/agua', { params: { data } });
  return lista(response, 'consumo de água').map((raw) => {
    const item = objeto(raw, 'registro de água');
    return { id: numero(item.id), quantidadeMl: numero(item.quantidadeMl), diaReferencia: texto(item.diaReferencia) };
  });
}

/**
 * Lê o resumo diário consolidado (kcal, água e peso) e completa os macros
 * usando as refeições reais de cada data. O endpoint atual de relatório não
 * contém macros; as consultas diárias são limitadas para não sobrecarregar a API.
 */
export async function buscarHistoricoDieta(periodoDias: PeriodoHistoricoDieta): Promise<HistoricoDieta> {
  const { data: resposta } = await apiClient.get<unknown>('/relatorios/consolidado', { params: { dias: periodoDias } });
  const relatorio = objeto(resposta, 'relatório consolidado');
  const inicio = texto(relatorio.inicio);
  const fim = texto(relatorio.fim);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(inicio) || !/^\d{4}-\d{2}-\d{2}$/.test(fim)) {
    throw new Error('O período retornado pelo relatório é inválido.');
  }
  const serie = lista(relatorio.serie, 'série do relatório').map((raw) => {
    const item = objeto(raw, 'dia do relatório');
    const peso = typeof item.peso === 'number' && Number.isFinite(item.peso) ? item.peso : null;
    return {
      data: texto(item.data), calorias: numero(item.calorias), aguaMl: numero(item.aguaMl), peso,
    };
  });
  const porData = new Map(serie.map((dia) => [dia.data, dia]));
  const datas: string[] = [];
  for (let cursor = new Date(`${inicio}T12:00:00Z`), limite = new Date(`${fim}T12:00:00Z`);
    cursor <= limite; cursor.setUTCDate(cursor.getUTCDate() + 1)) {
    datas.push(cursor.toISOString().slice(0, 10));
  }

  const refeicoesPorData = new Map<string, RefeicaoDia[]>();
  const datasMacrosIndisponiveis: string[] = [];
  let proxima = 0;
  const carregarGrupo = async () => {
    while (proxima < datas.length) {
      const data = datas[proxima++];
      if (!data) continue;
      try {
        refeicoesPorData.set(data, await buscarRefeicoes(data));
      } catch {
        datasMacrosIndisponiveis.push(data);
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(5, datas.length) }, () => carregarGrupo()));

  const dias = datas.map((data): HistoricoDietaDia => {
    const resumo = porData.get(data);
    const refeicoesDoDia = refeicoesPorData.get(data) ?? [];
    const macros = refeicoesDoDia.reduce((total, refeicao) => {
      for (const alimento of refeicao.alimentos) {
        total.proteinas += alimento.proteinas;
        total.carboidratos += alimento.carboidratos;
        total.gorduras += alimento.gorduras;
      }
      return total;
    }, { proteinas: 0, carboidratos: 0, gorduras: 0 });
    const calorias = resumo?.calorias ?? 0;
    const aguaMl = resumo?.aguaMl ?? 0;
    const peso = resumo?.peso ?? null;
    const macrosDisponiveis = !datasMacrosIndisponiveis.includes(data);
    return {
      data, calorias, ...macros, aguaMl, peso, macrosDisponiveis,
      temRegistro: calorias > 0 || aguaMl > 0 || peso !== null || macros.proteinas > 0 || macros.carboidratos > 0 || macros.gorduras > 0,
    };
  });

  return { periodoDias, inicio, fim, dias, datasMacrosIndisponiveis };
}

export async function adicionarAgua(data: string, quantidadeMl: number): Promise<AguaDia> {
  const { data: response } = await apiClient.post<unknown>('/agua', { diaReferencia: data, quantidadeMl, origem: 'manual' });
  const item = objeto(response, 'registro de água');
  return { id: numero(item.id), quantidadeMl: numero(item.quantidadeMl), diaReferencia: texto(item.diaReferencia) };
}

export async function concluirRefeicao(id: number): Promise<void> {
  await apiClient.patch(`/refeicoes/${id}/concluir`);
}

export async function criarRefeicao(data: string, nome: string, horario: string): Promise<RefeicaoDia> {
  const { data: response } = await apiClient.post<unknown>('/refeicoes', { nome, data, horario: horario || null });
  return parseRefeicao(response);
}

export async function editarRefeicao(id: number, data: string, nome: string, horario: string): Promise<RefeicaoDia> {
  const { data: response } = await apiClient.put<unknown>(`/refeicoes/${id}`, { nome, data, horario: horario || null });
  return parseRefeicao(response);
}

export async function removerRefeicao(id: number): Promise<void> {
  await apiClient.delete(`/refeicoes/${id}`);
}

export async function buscarSugestoesAlimento(query: string): Promise<SugestaoAlimento[]> {
  const { data } = await apiClient.get<unknown>('/api/alimentos/buscar', { params: { query } });
  return lista(data, 'resultados da busca de alimentos').map((raw) => {
    const item = objeto(raw, 'alimento sugerido');
    return { nome: texto(item.nome), porcao: typeof item.porcao === 'string' ? item.porcao : null,
      calorias: numero(item.calorias), proteinas: numero(item.proteinas), carboidratos: numero(item.carboidratos), gorduras: numero(item.gorduras) };
  });
}

export async function adicionarAlimento(refeicaoId: number, alimento: SugestaoAlimento): Promise<RefeicaoDia> {
  const { data } = await apiClient.post<unknown>(`/refeicoes/${refeicaoId}/alimentos`, {
    nome: alimento.nome, quantidade: alimento.porcao?.trim() || '100g', calorias: alimento.calorias,
    proteina: alimento.proteinas, carboidratos: alimento.carboidratos, gordura: alimento.gorduras,
  });
  return parseRefeicao(data);
}

export async function editarAlimento(refeicaoId: number, alimentoId: number, alimento: AlimentoEdicao): Promise<AlimentoDia> {
  const { data } = await apiClient.put<unknown>(`/refeicoes/${refeicaoId}/alimentos/${alimentoId}`, {
    nome: alimento.nome,
    quantidade: alimento.quantidade,
    calorias: alimento.calorias,
    proteina: alimento.proteinas,
    carboidratos: alimento.carboidratos,
    gordura: alimento.gorduras,
  });
  return parseAlimento(data);
}

export async function removerAlimento(refeicaoId: number, alimentoId: number): Promise<RefeicaoDia> {
  const { data } = await apiClient.delete<unknown>(`/refeicoes/${refeicaoId}/alimentos/${alimentoId}`);
  return parseRefeicao(data);
}

function parseRefeicao(raw: unknown): RefeicaoDia {
  const item = objeto(raw, 'refeição');
  const alimentos = Array.isArray(item.alimentos) ? item.alimentos.map(parseAlimento) : [];
  return { id: numero(item.id), nome: texto(item.nome), data: texto(item.data),
    horario: typeof item.horario === 'string' ? item.horario : null, status: texto(item.status),
    alimentos, totalCalorias: numero(item.totalCalorias, alimentos.reduce((sum, food) => sum + food.calorias, 0)) };
}

function parseAlimento(raw: unknown): AlimentoDia {
  const food = objeto(raw, 'alimento');
  return {
    id: numero(food.id), nome: texto(food.nome), quantidade: texto(food.quantidade),
    calorias: numero(food.calorias), proteinas: numero(food.proteina ?? food.proteinas),
    carboidratos: numero(food.carboidratos), gorduras: numero(food.gordura ?? food.gorduras),
  };
}

export async function buscarTreinos(): Promise<TreinoDia[]> {
  const { data } = await apiClient.get<unknown>('/treinos');
  return lista(data, 'treinos').map((raw) => {
    const treino = objeto(raw, 'treino');
    const exercicios = Array.isArray(treino.exercicios) ? treino.exercicios.map((rawExercise) => {
      const exercise = objeto(rawExercise, 'exercício');
      return { id: numero(exercise.id), nome: texto(exercise.nome),
        series: typeof exercise.series === 'number' ? exercise.series : null,
        repeticoes: typeof exercise.repeticoes === 'number' ? exercise.repeticoes : null,
        descricao: typeof exercise.descricao === 'string' ? exercise.descricao : null,
        grupoMuscular: typeof exercise.grupoMuscular === 'string' ? exercise.grupoMuscular : null };
    }) : [];
    return { id: numero(treino.id), nomeTreino: texto(treino.nomeTreino),
      tipoTreino: typeof treino.tipoTreino === 'string' ? treino.tipoTreino : null,
      diaSemana: texto(treino.diaSemana), exercicios };
  });
}

export async function criarFichaTreino(nomeTreino: string, diaSemana: string): Promise<TreinoDia> {
  const { data } = await apiClient.post<unknown>('/treinos', { nomeTreino, diaSemana });
  const treino = objeto(data, 'ficha de treino');
  return { id: numero(treino.id), nomeTreino: texto(treino.nomeTreino), tipoTreino: typeof treino.tipoTreino === 'string' ? treino.tipoTreino : null,
    diaSemana: texto(treino.diaSemana), exercicios: [] };
}

export interface FiltrosCatalogoExercicios {
  readonly name?: string;
  readonly equipment?: string;
  readonly difficulty?: string;
}

export async function buscarCatalogoExercicios(
  musculo: string,
  filtros: FiltrosCatalogoExercicios = {},
): Promise<ExercicioCatalogo[]> {
  const { data } = await apiClient.get<unknown>(`/api/catalogo-exercicios/musculo/${encodeURIComponent(musculo)}`, {
    params: Object.fromEntries(Object.entries(filtros).filter(([, value]) => Boolean(value))),
  });
  return lista(data, 'catálogo de exercícios').map((raw) => {
    const item = objeto(raw, 'exercício do catálogo');
    return { name: texto(item.name), type: texto(item.type), muscle: texto(item.muscle), equipment: texto(item.equipment),
      difficulty: texto(item.difficulty), instructions: texto(item.instructions), gifUrl: texto(item.gifUrl) };
  });
}

export async function adicionarExercicioFicha(treinoId: number, exercicio: ExercicioCatalogo, series: number, repeticoes: number): Promise<void> {
  await apiClient.post(`/treinos/${treinoId}/exercicios`, { nome: exercicio.name, series, repeticoes,
    descricao: exercicio.instructions, grupoMuscular: exercicio.muscle });
}

export async function buscarTreinoDoDia(dia: string): Promise<TreinoDia | null> {
  const response = await apiClient.get<unknown>('/treinos/dia', { params: { diaSemana: dia }, validateStatus: (status) => status === 200 || status === 204 });
  if (response.status === 204) return null;
  const treino = objeto(response.data, 'treino');
  const exercicios = Array.isArray(treino.exercicios) ? treino.exercicios.map((raw) => {
    const item = objeto(raw, 'exercício');
    return { id: numero(item.id), nome: texto(item.nome), series: typeof item.series === 'number' ? item.series : null,
      repeticoes: typeof item.repeticoes === 'number' ? item.repeticoes : null,
      descricao: typeof item.descricao === 'string' ? item.descricao : null,
      grupoMuscular: typeof item.grupoMuscular === 'string' ? item.grupoMuscular : null };
  }) : [];
  return { id: numero(treino.id), nomeTreino: texto(treino.nomeTreino), tipoTreino: typeof treino.tipoTreino === 'string' ? treino.tipoTreino : null, diaSemana: texto(treino.diaSemana), exercicios };
}

function parseSessao(raw: unknown): SessaoExecucao {
  const session = objeto(raw, 'sessão de treino');
  const series = Array.isArray(session.series) ? session.series.map((rawSet) => {
    const set = objeto(rawSet, 'série');
    return { id: numero(set.id), exercicioId: numero(set.exercicioId), nomeExercicio: typeof set.nomeExercicio === 'string' ? set.nomeExercicio : null,
      numeroSerie: numero(set.numeroSerie), carga: typeof set.carga === 'number' ? set.carga : null,
      repeticoes: typeof set.repeticoes === 'number' ? set.repeticoes : null, status: texto(set.status),
      unidadeCarga: texto(set.unidadeCarga, 'KG'), tipo: texto(set.tipo, 'NORMAL') };
  }) : [];
  return { id: numero(session.id), treinoId: numero(session.treinoId), data: texto(session.data), status: texto(session.status),
    horarioInicio: typeof session.horarioInicio === 'string' ? session.horarioInicio : null,
    horarioFim: typeof session.horarioFim === 'string' ? session.horarioFim : null,
    totalSeries: numero(session.totalSeries, series.length), seriesConcluidas: numero(session.seriesConcluidas), series };
}

export async function buscarSessaoHoje(treinoId: number): Promise<SessaoExecucao | null> {
  const response = await apiClient.get<unknown>(`/treinos/${treinoId}/sessoes/hoje`, { validateStatus: (status) => status === 200 || status === 204 });
  return response.status === 204 ? null : parseSessao(response.data);
}
export async function iniciarSessao(treinoId: number, data: string): Promise<SessaoExecucao> {
  const { data: raw } = await apiClient.post<unknown>(`/treinos/${treinoId}/sessoes`, null, { params: { data } });
  const session = parseSessao(raw);
  if (session.status === 'PENDENTE') {
    const { data: started } = await apiClient.patch<unknown>(`/sessoes/${session.id}/iniciar`);
    return parseSessao(started);
  }
  return session;
}
export async function atualizarStatusSessao(id: number, action: 'pausar' | 'retomar' | 'concluir'): Promise<SessaoExecucao> {
  const { data } = await apiClient.patch<unknown>(`/sessoes/${id}/${action}`);
  return parseSessao(data);
}
export async function registrarSerie(sessaoId: number, exercicioId: number, carga: number | null, repeticoes: number): Promise<void> {
  const key = `${Date.now()}-${Math.random().toString(36).slice(2)}-${exercicioId}`;
  await apiClient.post(`/sessoes/${sessaoId}/series`, { exercicioId, carga, repeticoes, tipo: 'NORMAL', idempotencyKey: key });
}
export async function concluirSerie(id: number): Promise<void> { await apiClient.patch(`/series/${id}/concluir`); }
export async function atualizarSerie(id: number, exercicioId: number, carga: number | null, repeticoes: number, tipo = 'NORMAL'): Promise<void> {
  await apiClient.put(`/series/${id}`, { exercicioId, carga, repeticoes, tipo });
}
export async function excluirSerie(id: number, confirmar = false): Promise<void> {
  await apiClient.delete(`/series/${id}`, { params: { confirmar } });
}
export async function excluirExercicioFicha(id: number): Promise<void> { await apiClient.delete(`/exercicios/${id}`); }
export async function buscarUltimaExecucao(exercicioId: number): Promise<UltimaExecucaoExercicio> {
  const { data } = await apiClient.get<unknown>(`/exercicios/${exercicioId}/ultima-execucao`);
  const item = objeto(data, 'última execução do exercício');
  return {
    data: typeof item.data === 'string' ? item.data : null,
    ultimaCarga: typeof item.ultimaCarga === 'number' ? item.ultimaCarga : null,
    ultimasRepeticoes: typeof item.ultimasRepeticoes === 'number' ? item.ultimasRepeticoes : null,
    quantidadeSeries: typeof item.quantidadeSeries === 'number' ? item.quantidadeSeries : null,
    melhorCarga: typeof item.melhorCarga === 'number' ? item.melhorCarga : null,
  };
}

export async function buscarEvolucao(): Promise<{ pesos: PesoDia[]; medidas: MedidasDia[] }> {
  const [pesoResponse, medidaResponse] = await Promise.all([
    apiClient.get<unknown>('/evolucao/pesos'), apiClient.get<unknown>('/evolucao/medidas'),
  ]);
  const pesos = lista(pesoResponse.data, 'histórico de peso').map((raw) => {
    const item = objeto(raw, 'registro de peso'); return { id: numero(item.id), data: texto(item.data), peso: numero(item.peso) };
  });
  const medidas = lista(medidaResponse.data, 'histórico de medidas').map((raw) => {
    const item = objeto(raw, 'medida corporal');
    const optional = (key: string) => typeof item[key] === 'number' ? item[key] as number : null;
    const valores = Object.fromEntries(MEDIDAS_CAMPOS.map(({ key }) => [key, optional(key)])) as ValoresMedidas;
    return { id: numero(item.id), data: texto(item.data), ...valores };
  });
  return { pesos, medidas };
}
export async function salvarPeso(data: string, peso: number): Promise<void> { await apiClient.post('/evolucao/pesos', { data, peso }); }
export async function atualizarPeso(id: number, data: string, peso: number): Promise<void> {
  await apiClient.put(`/evolucao/pesos/${id}`, { data, peso });
}
export async function removerPeso(id: number): Promise<void> {
  await apiClient.delete(`/evolucao/pesos/${id}`);
}
export async function salvarMedidas(data: string, medidas: ValoresMedidas): Promise<void> {
  await apiClient.post('/evolucao/medidas', { data, ...medidas });
}
export async function atualizarMedidas(id: number, data: string, medidas: ValoresMedidas): Promise<void> {
  await apiClient.put(`/evolucao/medidas/${id}`, { data, ...medidas });
}
export async function removerMedida(id: number): Promise<void> {
  await apiClient.delete(`/evolucao/medidas/${id}`);
}

export async function buscarFotosProgresso(): Promise<FotoProgresso[]> {
  const { data } = await apiClient.get<unknown>('/evolucao/fotos');
  return lista(data, 'fotos de progresso').map((raw) => {
    const item = objeto(raw, 'foto de progresso');
    const pose = texto(item.pose).toUpperCase();
    const registro = texto(item.data);
    const id = numero(item.id);
    if (id <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(registro) || !['FRENTE', 'COSTAS', 'LADO'].includes(pose)) {
      throw new Error('A API retornou uma foto de progresso inválida.');
    }
    return {
      id,
      data: registro,
      pose: pose as FotoPose,
      descricao: typeof item.descricao === 'string' && item.descricao.trim() ? item.descricao : null,
    };
  });
}

export async function buscarImagemFoto(id: number): Promise<string> {
  const { data, headers } = await apiClient.get<ArrayBuffer>(`/evolucao/fotos/${id}/imagem`, { responseType: 'arraybuffer' });
  const contentType = (String(headers['content-type'] ?? '').split(';')[0] ?? '').trim().toLowerCase();
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(contentType)) {
    throw new Error('O servidor retornou um formato de imagem não permitido.');
  }
  return `data:${contentType};base64,${bytesParaBase64(data)}`;
}

export async function salvarFotoProgresso(foto: NovaFotoProgresso): Promise<void> {
  await apiClient.post('/evolucao/fotos', foto);
}

export async function removerFotoProgresso(id: number): Promise<void> {
  await apiClient.delete(`/evolucao/fotos/${id}`);
}
