import { dataPesoParaCampo, dataPesoParaISO, formatarDataPeso, validarPeso } from './weight';

describe('registro de peso', () => {
  it('formata a data digitada e valida dias reais incluindo anos bissextos', () => {
    expect(formatarDataPeso('29022024')).toBe('29/02/2024');
    expect(dataPesoParaISO('29/02/2024')).toBe('2024-02-29');
    expect(dataPesoParaISO('29/02/2025')).toBeNull();
    expect(dataPesoParaCampo('2026-12-10')).toBe('10/12/2026');
  });

  it('aceita vírgula decimal e limita o peso ao intervalo do backend', () => {
    expect(validarPeso('80,5')).toEqual({ valor: 80.5, erro: null });
    expect(validarPeso('19,9').erro).toContain('20 e 300');
    expect(validarPeso('301').erro).toContain('20 e 300');
    expect(validarPeso('abc').erro).toContain('numérico');
    expect(validarPeso('').erro).toContain('Informe o peso');
  });
});
