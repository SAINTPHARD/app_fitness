export interface ResultadoPeso {
  readonly valor: number | null;
  readonly erro: string | null;
}

export function formatarDataPeso(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

export function dataPesoParaISO(value: string): string | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  if (!match) return null;
  const dia = Number(match[1]);
  const mes = Number(match[2]);
  const ano = Number(match[3]);
  const bissexto = ano % 400 === 0 || (ano % 4 === 0 && ano % 100 !== 0);
  const diasNoMes = [31, bissexto ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const limiteDoMes = diasNoMes[mes - 1] ?? 0;
  if (ano < 1 || mes < 1 || mes > 12 || dia < 1 || dia > limiteDoMes) return null;
  return `${String(ano).padStart(4, '0')}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}

export function dataPesoParaCampo(value: string): string {
  const [ano, mes, dia] = value.split('-');
  return ano && mes && dia ? `${dia}/${mes}/${ano}` : '';
}

export function validarPeso(value: string): ResultadoPeso {
  const texto = value.trim();
  if (!texto) return { valor: null, erro: 'Informe o peso em quilogramas.' };
  const numero = Number(texto.replace(',', '.'));
  if (!Number.isFinite(numero)) return { valor: null, erro: 'Informe um peso numérico válido.' };
  if (numero < 20 || numero > 300) return { valor: null, erro: 'Informe um peso entre 20 e 300 kg.' };
  return { valor: numero, erro: null };
}
