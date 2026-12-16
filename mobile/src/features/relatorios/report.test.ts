import { calcularComparacao, montarCsvRelatorio, montarHtmlRelatorio, parseRelatorioConsolidado } from './report';

const resposta = {
  periodoDias: 7,
  inicio: '2026-12-04',
  fim: '2026-12-10',
  atual: {
    caloriasMedia: 1800, hidratacaoMediaMl: 2100, variacaoPeso: -0.5, sessoesConcluidas: 3,
    frequenciaSemanal: 3, aderenciaPercentual: 75, volumeTotalKg: 4200,
  },
  anterior: {
    caloriasMedia: 1700, hidratacaoMediaMl: 2000, variacaoPeso: null, sessoesConcluidas: 2,
    frequenciaSemanal: 2, aderenciaPercentual: 60, volumeTotalKg: 3100,
  },
  serie: [
    { data: '2026-12-04', calorias: 1800, aguaMl: 2000, peso: 80, sessoes: 1, sessoesConcluidas: 1 },
    { data: '2026-12-05', calorias: 0, aguaMl: 0, peso: null, sessoes: 0, sessoesConcluidas: 0 },
  ],
  volumePorGrupo: [{ grupoMuscular: '<Peitoral>', volumeKg: 4200 }],
};

describe('relatório consolidado', () => {
  it('converte a resposta real da API e preserva dias sem peso', () => {
    const relatorio = parseRelatorioConsolidado(resposta, 7);
    expect(relatorio.serie[1]?.peso).toBeNull();
    expect(relatorio.volumePorGrupo[0]?.volumeKg).toBe(4200);
  });

  it('rejeita períodos e datas inconsistentes', () => {
    expect(() => parseRelatorioConsolidado(resposta, 30)).toThrow('não corresponde');
    expect(() => parseRelatorioConsolidado({ ...resposta, fim: '2026-02-30' }, 7)).toThrow('data final');
  });

  it('calcula a comparação percentual e não inventa base quando o anterior é zero', () => {
    expect(calcularComparacao(1800, 1700)).toBe(5.9);
    expect(calcularComparacao(1, 0)).toBeNull();
    expect(calcularComparacao(null, 2)).toBeNull();
  });

  it('gera CSV legível e PDF sem inserir conteúdo de grupo como HTML', () => {
    const relatorio = parseRelatorioConsolidado(resposta, 7);
    const csv = montarCsvRelatorio(relatorio);
    const html = montarHtmlRelatorio(relatorio);
    expect(csv.startsWith('\uFEFF"data";')).toBe(true);
    expect(csv).toContain('"04/12/2026"');
    expect(html).toContain('&lt;Peitoral&gt;');
    expect(html).not.toContain('<Peitoral>');
  });
});
