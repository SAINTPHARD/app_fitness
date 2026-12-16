import { filtrarPesosDoPeriodo } from './chart';

describe('filtrarPesosDoPeriodo', () => {
  const pesos = [
    { id: 4, data: '2026-12-09', peso: 79.8 },
    { id: 1, data: '2026-11-30', peso: 80.4 },
    { id: 3, data: '2026-12-03', peso: 80.1 },
    { id: 2, data: '2026-12-02', peso: 80.2 },
    { id: 5, data: '2026-12-10', peso: 79.5 },
  ];

  it('retorna somente os registros dos últimos sete dias em ordem cronológica', () => {
    expect(filtrarPesosDoPeriodo(pesos, 7, '2026-12-09').map((item) => item.id)).toEqual([3, 4]);
  });

  it('inclui o início do período mensal e ignora datas futuras', () => {
    expect(filtrarPesosDoPeriodo(pesos, 30, '2026-12-09').map((item) => item.id)).toEqual([1, 2, 3, 4]);
  });

  it('retorna uma lista vazia quando não há registros no período', () => {
    expect(filtrarPesosDoPeriodo(pesos, 7, '2027-01-01')).toEqual([]);
  });
});
