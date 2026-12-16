import { create } from 'axios';

export interface AlimentoOpenFoodFacts {
  readonly id: string;
  readonly nome: string;
  readonly caloriasPor100g: number;
  readonly proteinasPor100g: number;
  readonly carboidratosPor100g: number;
  readonly gordurasPor100g: number;
}

const clienteOpenFoodFacts = create({
  baseURL: 'https://search.openfoodfacts.org',
  timeout: 8_000,
  headers: {
    Accept: 'application/json',
    'User-Agent': 'SystemFitnessMobile/1.0 (https://app-fitness-mpmk.onrender.com)',
  },
});
const CACHE_TTL_MS = 60_000;
const INTERVALO_MINIMO_BUSCA_MS = 6_100;
const cacheBuscas = new Map<string, { criadoEm: number; alimentos: AlimentoOpenFoodFacts[] }>();
let ultimaBuscaIniciada = 0;
let filaDeBusca: Promise<void> = Promise.resolve();

export async function buscarAlimentosOpenFoodFacts(query: string): Promise<AlimentoOpenFoodFacts[]> {
  const termo = query.trim();
  if (termo.length < 2) return [];
  const chave = termo.toLocaleLowerCase('pt-BR');
  const cache = cacheBuscas.get(chave);
  if (cache && Date.now() - cache.criadoEm < CACHE_TTL_MS) return cache.alimentos;

  await aguardarIntervaloDeBusca();

  const { data } = await clienteOpenFoodFacts.get<unknown>('/search', {
    params: {
      q: termo,
      langs: 'pt,en',
      fields: 'code,product_name,product_name_pt,brands,nutriments',
      page_size: 24,
      boost_phrase: true,
    },
  });
  const alimentos = parseOpenFoodFactsResponse(data);
  cacheBuscas.set(chave, { criadoEm: Date.now(), alimentos });
  if (cacheBuscas.size > 64) {
    const primeiraChave = cacheBuscas.keys().next().value;
    if (primeiraChave) cacheBuscas.delete(primeiraChave);
  }
  return alimentos;
}

async function aguardarIntervaloDeBusca(): Promise<void> {
  let liberar!: () => void;
  const anterior = filaDeBusca;
  filaDeBusca = new Promise<void>((resolve) => { liberar = resolve; });
  await anterior;
  try {
    const espera = INTERVALO_MINIMO_BUSCA_MS - (Date.now() - ultimaBuscaIniciada);
    if (espera > 0) await new Promise<void>((resolve) => setTimeout(resolve, espera));
    ultimaBuscaIniciada = Date.now();
  } finally {
    liberar();
  }
}

export function parseOpenFoodFactsResponse(response: unknown): AlimentoOpenFoodFacts[] {
  const payload = record(response);
  const products = Array.isArray(payload.hits) ? payload.hits : payload.products;
  if (!Array.isArray(products)) return [];

  return products.flatMap((value, index) => {
    const product = record(value);
    const nutriments = record(product.nutriments);
    const nomeBase = firstText(product.product_name_pt, product.product_name);
    const caloriasPor100g = numero(nutriments['energy-kcal_100g']);
    if (!nomeBase || caloriasPor100g <= 0) return [];

    const marca = primeiraMarca(product.brands);
    const codigo = firstText(product.code?.toString());
    const id = codigo || `off-${index}-${nomeBase.toLocaleLowerCase('pt-BR').replace(/[^\p{L}\p{N}]+/gu, '-')}`;
    return [{
      id,
      nome: marca ? `${nomeBase} (${marca})` : nomeBase,
      caloriasPor100g,
      proteinasPor100g: numero(nutriments.proteins_100g),
      carboidratosPor100g: numero(nutriments.carbohydrates_100g),
      gordurasPor100g: numero(nutriments.fat_100g),
    }];
  });
}

function primeiraMarca(value: unknown): string | null {
  const valores = Array.isArray(value) ? value : typeof value === 'string' ? value.split(',') : [];
  for (const item of valores) {
    if (typeof item !== 'string' || !item.trim()) continue;
    const limpa = item.trim().replace(/^[a-z]{2,3}:/i, '');
    if (limpa) return limpa;
  }
  return null;
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function firstText(...values: unknown[]): string | null {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return null;
}

function numero(value: unknown): number {
  const parsed = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : 0;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}
