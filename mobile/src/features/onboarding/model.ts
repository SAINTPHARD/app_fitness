import type { CurrentUser, Objetivo } from '../../types/auth';

export const objetivos = {
  EMAGRECER: 'Emagrecer', MANTER: 'Manter o peso', HIPERTROFIA: 'Ganhar massa muscular',
} satisfies Record<Objetivo, string>;

export const atividades = {
  SEDENTARIO: 'Sedentário', LEVE: 'Levemente ativo', ATIVO: 'Moderadamente ativo', MUITO_ATIVO: 'Muito ativo',
} as const;
export const dias = ['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB', 'DOM'] as const;
type Atividade = keyof typeof atividades;
export type Dia = (typeof dias)[number];

export interface Metricas {
  peso: number;
  altura: number;
  idade: number;
  sexo: 'M' | 'F';
  objetivo: Objetivo;
}

export interface Preferencias {
  nivelAtividade: Atividade;
  diasTreino: Dia[];
  pais: string;
  pesoAlvo: number | null;
}

export interface Rascunho {
  objetivo: Objetivo | null;
  atividade: Atividade | null;
  diasTreino: Dia[];
  sexo: Metricas['sexo'] | null;
  nascimento: string;
  pais: string;
  altura: string;
  peso: string;
  pesoAlvo: string;
}

export const metasCampos = {
  calorias: { rotulo: 'Calorias (kcal)', min: 1, max: 10000 },
  proteinas: { rotulo: 'Proteínas (g)', min: 0, max: 1000 },
  carboidratos: { rotulo: 'Carboidratos (g)', min: 0, max: 1500 },
  gorduras: { rotulo: 'Gorduras (g)', min: 0, max: 500 },
  aguaMl: { rotulo: 'Água (ml)', min: 250, max: 10000 },
} as const;
export const chavesMetas = Object.keys(metasCampos) as (keyof typeof metasCampos)[];
export type Metas = Record<keyof typeof metasCampos, number>;

export function perfilCompleto(usuario: CurrentUser): boolean {
  const m = usuario.metricas;
  // O backend preenche métricas ausentes com valores padrão, mas deixa objetivo nulo.
  return Boolean(m?.objetivo && m.sexo && m.idade && m.peso && m.peso > 0 && m.altura && m.altura > 0);
}

export function obterIdade(nascimento: string, hoje = new Date()): number | null {
  const partes = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(nascimento.trim());
  if (!partes) return null;
  const dia = Number(partes[1]);
  const mes = Number(partes[2]);
  const ano = Number(partes[3]);
  const data = new Date(ano, mes - 1, dia);
  if (data.getFullYear() !== ano || data.getMonth() !== mes - 1 || data.getDate() !== dia || data > hoje) return null;

  const fezAniversario = hoje.getMonth() > mes - 1 || (hoje.getMonth() === mes - 1 && hoje.getDate() >= dia);
  const idade = hoje.getFullYear() - ano - (fezAniversario ? 0 : 1);
  return idade >= 1 && idade <= 120 ? idade : null;
}

export function formatarNascimento(texto: string): string {
  const numeros = texto.replace(/\D/g, '').slice(0, 8);
  return [numeros.slice(0, 2), numeros.slice(2, 4), numeros.slice(4)].filter(Boolean).join('/');
}

function lerDecimal(texto: string): number {
  const valor = texto.trim();
  return /^\d+(?:[.,]\d+)?$/.test(valor) ? Number(valor.replace(',', '.')) : NaN;
}

export function validarEtapa(etapa: number, dados: Rascunho): string | null {
  if (etapa === 0 && !dados.objetivo) return 'Escolha seu objetivo.';
  if (etapa === 1 && !dados.atividade) return 'Escolha seu nível de atividade.';
  if (etapa === 2) {
    if (!dados.sexo) return 'Selecione o sexo utilizado para o cálculo.';
    if (obterIdade(dados.nascimento) === null) return 'Informe uma data de nascimento válida.';
  }
  if (etapa === 3) {
    const altura = lerDecimal(dados.altura);
    const peso = lerDecimal(dados.peso);
    const pesoAlvo = lerDecimal(dados.pesoAlvo);
    if (!(altura >= 50 && altura <= 250)) return 'Informe a altura entre 50 e 250 cm.';
    if (!(peso >= 20 && peso <= 300)) return 'Informe o peso entre 20 e 300 kg.';
    if (dados.pesoAlvo.trim() && !(pesoAlvo >= 20 && pesoAlvo <= 300)) return 'Informe um peso-alvo entre 20 e 300 kg.';
  }
  return null;
}

export function prepararPerfil(dados: Rascunho): { metricas: Metricas; preferencias: Preferencias } | null {
  const idade = obterIdade(dados.nascimento);
  if (!dados.objetivo || !dados.atividade || !dados.sexo || idade === null || validarEtapa(3, dados)) return null;
  return {
    metricas: { peso: lerDecimal(dados.peso), altura: lerDecimal(dados.altura), idade, sexo: dados.sexo, objetivo: dados.objetivo },
    preferencias: {
      nivelAtividade: dados.atividade, diasTreino: dados.diasTreino, pais: dados.pais.trim(),
      pesoAlvo: dados.pesoAlvo.trim() ? lerDecimal(dados.pesoAlvo) : null,
    },
  };
}

export function sugerirMetas(metricas: Metricas, atividade: Atividade): Metas | null {
  const { peso, altura, idade, sexo, objetivo } = metricas;
  if (idade < 19 || idade > 78) return null;
  const fatores = { SEDENTARIO: 1.2, LEVE: 1.375, ATIVO: 1.55, MUITO_ATIVO: 1.725 };
  const ajustes = { EMAGRECER: 0.8, MANTER: 1, HIPERTROFIA: 1.15 };
  const proteinaPorKg = { EMAGRECER: 2.2, MANTER: 2, HIPERTROFIA: 2.1 };
  const tmb = 10 * peso + 6.25 * altura - 5 * idade + (sexo === 'M' ? 5 : -161);
  const calorias = Math.round(tmb * fatores[atividade] * ajustes[objetivo]);
  const proteinas = Math.round(peso * proteinaPorKg[objetivo]);
  const gorduras = Math.round(peso * 0.9);
  const restante = calorias - proteinas * 4 - gorduras * 9;
  const metas = {
    calorias, proteinas, gorduras,
    carboidratos: Math.round(restante / 4),
    aguaMl: Math.round(peso * 35 / 50) * 50,
  };
  if (calorias < 1200 || restante < 0) return null;
  return metasValidas(metas) ? metas : null;
}

export function metasValidas(metas: Metas): boolean {
  return chavesMetas.every((campo) => {
    const { min, max } = metasCampos[campo];
    return Number.isInteger(metas[campo]) && metas[campo] >= min && metas[campo] <= max;
  });
}

export function calcularImc(peso: number, alturaCm: number): number {
  return peso / ((alturaCm / 100) ** 2);
}
