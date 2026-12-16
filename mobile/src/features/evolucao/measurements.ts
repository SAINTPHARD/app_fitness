export const MEDIDAS_CAMPOS = [
  { key: 'cintura', label: 'Cintura', unit: 'cm', min: 30, max: 200, group: 'principal' },
  { key: 'braco', label: 'Braço', unit: 'cm', min: 10, max: 80, group: 'principal' },
  { key: 'perna', label: 'Perna', unit: 'cm', min: 20, max: 100, group: 'principal' },
  { key: 'gordura', label: 'Gordura corporal', unit: '%', min: 2, max: 70, group: 'principal' },
  { key: 'torax', label: 'Tórax', unit: 'cm', min: 30, max: 250, group: 'principal' },
  { key: 'quadril', label: 'Quadril', unit: 'cm', min: 30, max: 250, group: 'principal' },
  { key: 'pescoco', label: 'Pescoço', unit: 'cm', min: 15, max: 100, group: 'principal' },
  { key: 'bracoDireito', label: 'Braço direito', unit: 'cm', min: 10, max: 100, group: 'lateral' },
  { key: 'bracoEsquerdo', label: 'Braço esquerdo', unit: 'cm', min: 10, max: 100, group: 'lateral' },
  { key: 'pernaDireita', label: 'Perna direita', unit: 'cm', min: 20, max: 150, group: 'lateral' },
  { key: 'pernaEsquerda', label: 'Perna esquerda', unit: 'cm', min: 20, max: 150, group: 'lateral' },
  { key: 'panturrilhaDireita', label: 'Panturrilha direita', unit: 'cm', min: 10, max: 100, group: 'lateral' },
  { key: 'panturrilhaEsquerda', label: 'Panturrilha esquerda', unit: 'cm', min: 10, max: 100, group: 'lateral' },
] as const;

export type MedidaCampo = (typeof MEDIDAS_CAMPOS)[number]['key'];
export type CamposMedidas = Record<MedidaCampo, string>;
export type ValoresMedidas = Record<MedidaCampo, number | null>;

export function camposMedidasVazios(): CamposMedidas {
  return Object.fromEntries(MEDIDAS_CAMPOS.map(({ key }) => [key, ''])) as CamposMedidas;
}

export function camposMedidasDoRegistro(registro: Partial<ValoresMedidas>): CamposMedidas {
  return Object.fromEntries(MEDIDAS_CAMPOS.map(({ key }) => [key, registro[key] == null ? '' : String(registro[key])])) as CamposMedidas;
}

export function validarCamposMedidas(campos: CamposMedidas): { readonly valores: ValoresMedidas; readonly erro: null } | { readonly valores: null; readonly erro: string } {
  const valores = {} as ValoresMedidas;
  let preenchidos = 0;
  for (const campo of MEDIDAS_CAMPOS) {
    const texto = campos[campo.key].trim();
    if (!texto) {
      valores[campo.key] = null;
      continue;
    }
    const numero = Number(texto.replace(',', '.'));
    if (!Number.isFinite(numero) || numero <= 0) {
      return { valores: null, erro: `Informe um valor numérico válido para ${campo.label.toLowerCase()}.` };
    }
    if (numero < campo.min || numero > campo.max) {
      return { valores: null, erro: `${campo.label} deve ficar entre ${campo.min} e ${campo.max} ${campo.unit}.` };
    }
    valores[campo.key] = numero;
    preenchidos += 1;
  }
  if (preenchidos === 0) return { valores: null, erro: 'Preencha pelo menos uma medida corporal.' };
  return { valores, erro: null };
}
