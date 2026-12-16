import type { PesoDia } from '../../services/fitness';

export type PeriodoGraficoPeso = 7 | 30;

function isoLocal(data: Date): string {
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const dia = String(data.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

export function filtrarPesosDoPeriodo(
  pesos: readonly PesoDia[],
  periodo: PeriodoGraficoPeso,
  hoje: string,
): PesoDia[] {
  const [ano = 1970, mes = 1, dia = 1] = hoje.split('-').map(Number);
  const inicio = new Date(ano, mes - 1, dia, 12);
  inicio.setDate(inicio.getDate() - periodo + 1);
  const dataInicio = isoLocal(inicio);

  return pesos
    .filter((item) => item.data >= dataInicio && item.data <= hoje)
    .slice()
    .sort((a, b) => a.data.localeCompare(b.data));
}
