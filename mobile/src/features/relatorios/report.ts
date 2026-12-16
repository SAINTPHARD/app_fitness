export type PeriodoRelatorio = 7 | 30 | 90;

export interface MetricasRelatorio {
  readonly caloriasMedia: number;
  readonly hidratacaoMediaMl: number;
  readonly variacaoPeso: number | null;
  readonly sessoesConcluidas: number;
  readonly frequenciaSemanal: number;
  readonly aderenciaPercentual: number;
  readonly volumeTotalKg: number;
}

export interface RelatorioDia {
  readonly data: string;
  readonly calorias: number;
  readonly aguaMl: number;
  readonly peso: number | null;
  readonly sessoes: number;
  readonly sessoesConcluidas: number;
}

export interface VolumeGrupo {
  readonly grupoMuscular: string;
  readonly volumeKg: number;
}

export interface RelatorioConsolidado {
  readonly periodoDias: PeriodoRelatorio;
  readonly inicio: string;
  readonly fim: string;
  readonly atual: MetricasRelatorio;
  readonly anterior: MetricasRelatorio;
  readonly serie: readonly RelatorioDia[];
  readonly volumePorGrupo: readonly VolumeGrupo[];
}

function registro(value: unknown, nome: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Resposta inválida para ' + nome + '.');
  }
  return value as Record<string, unknown>;
}

function numero(value: unknown, nome: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error('O campo ' + nome + ' retornado pelo relatório é inválido.');
  }
  return value;
}

function numeroOuNulo(value: unknown, nome: string): number | null {
  return value === null ? null : numero(value, nome);
}

function dataISO(value: unknown, nome: string): string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error('A data ' + nome + ' retornada pelo relatório é inválida.');
  }
  const data = new Date(value + 'T12:00:00Z');
  if (Number.isNaN(data.getTime()) || data.toISOString().slice(0, 10) !== value) {
    throw new Error('A data ' + nome + ' retornada pelo relatório é inválida.');
  }
  return value;
}

function metricas(value: unknown, nome: string): MetricasRelatorio {
  const item = registro(value, nome);
  return {
    caloriasMedia: numero(item.caloriasMedia, nome + '.caloriasMedia'),
    hidratacaoMediaMl: numero(item.hidratacaoMediaMl, nome + '.hidratacaoMediaMl'),
    variacaoPeso: numeroOuNulo(item.variacaoPeso, nome + '.variacaoPeso'),
    sessoesConcluidas: numero(item.sessoesConcluidas, nome + '.sessoesConcluidas'),
    frequenciaSemanal: numero(item.frequenciaSemanal, nome + '.frequenciaSemanal'),
    aderenciaPercentual: numero(item.aderenciaPercentual, nome + '.aderenciaPercentual'),
    volumeTotalKg: numero(item.volumeTotalKg, nome + '.volumeTotalKg'),
  };
}

export function parseRelatorioConsolidado(value: unknown, periodoEsperado: PeriodoRelatorio): RelatorioConsolidado {
  const item = registro(value, 'relatório consolidado');
  if (item.periodoDias !== periodoEsperado) {
    throw new Error('O período retornado pelo relatório não corresponde à solicitação.');
  }
  const inicio = dataISO(item.inicio, 'inicial');
  const fim = dataISO(item.fim, 'final');
  if (inicio > fim) throw new Error('O intervalo retornado pelo relatório é inválido.');

  if (!Array.isArray(item.serie) || !Array.isArray(item.volumePorGrupo)) {
    throw new Error('As listas do relatório retornado pela API são inválidas.');
  }
  const serie = item.serie.map((raw, index): RelatorioDia => {
    const dia = registro(raw, 'dia do relatório');
    const peso = numeroOuNulo(dia.peso, 'serie[' + index + '].peso');
    return {
      data: dataISO(dia.data, 'do dia'),
      calorias: numero(dia.calorias, 'calorias'),
      aguaMl: numero(dia.aguaMl, 'aguaMl'),
      peso,
      sessoes: numero(dia.sessoes, 'sessoes'),
      sessoesConcluidas: numero(dia.sessoesConcluidas, 'sessoesConcluidas'),
    };
  });
  const volumePorGrupo = item.volumePorGrupo.map((raw): VolumeGrupo => {
    const grupo = registro(raw, 'volume por grupo muscular');
    if (typeof grupo.grupoMuscular !== 'string' || !grupo.grupoMuscular.trim()) {
      throw new Error('O grupo muscular retornado pelo relatório é inválido.');
    }
    return {
      grupoMuscular: grupo.grupoMuscular,
      volumeKg: numero(grupo.volumeKg, 'volumeKg'),
    };
  });

  return {
    periodoDias: periodoEsperado,
    inicio,
    fim,
    atual: metricas(item.atual, 'atual'),
    anterior: metricas(item.anterior, 'anterior'),
    serie,
    volumePorGrupo,
  };
}

export function calcularComparacao(atual: number | null, anterior: number | null): number | null {
  if (atual === null || anterior === null || !Number.isFinite(atual) || !Number.isFinite(anterior) || anterior === 0) return null;
  return Number((((atual - anterior) / Math.abs(anterior)) * 100).toFixed(1));
}

export function formatarNumeroRelatorio(value: number): string {
  return value.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
}

function formatarData(value: string): string {
  const [ano, mes, dia] = value.split('-');
  return ano && mes && dia ? dia + '/' + mes + '/' + ano : value;
}

function csvCell(value: string | number): string {
  return '"' + String(value).replace(/"/g, '""') + '"';
}

export function montarCsvRelatorio(relatorio: RelatorioConsolidado): string {
  const cabecalho = ['data', 'calorias_kcal', 'agua_ml', 'peso_kg', 'sessoes', 'sessoes_concluidas'];
  const linhas = relatorio.serie.map((item) => [
    formatarData(item.data), item.calorias, item.aguaMl, item.peso === null ? '' : formatarNumeroRelatorio(item.peso),
    item.sessoes, item.sessoesConcluidas,
  ]);
  return '\uFEFF' + [cabecalho, ...linhas].map((linha) => linha.map(csvCell).join(';')).join('\r\n');
}

function escaparHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export function montarHtmlRelatorio(relatorio: RelatorioConsolidado): string {
  const rotulos: readonly [keyof MetricasRelatorio, string, string][] = [
    ['caloriasMedia', 'Média calórica', 'kcal'],
    ['hidratacaoMediaMl', 'Hidratação média', 'ml'],
    ['variacaoPeso', 'Variação de peso', 'kg'],
    ['sessoesConcluidas', 'Sessões concluídas', ''],
    ['frequenciaSemanal', 'Frequência de treino', '/semana'],
    ['aderenciaPercentual', 'Aderência à ficha', '%'],
    ['volumeTotalKg', 'Volume total', 'kg'],
  ];
  const metricasHtml = rotulos.map(([chave, titulo, unidade]) => {
    const valor = relatorio.atual[chave];
    const texto = valor === null ? 'Dados insuficientes' : formatarNumeroRelatorio(valor) + (unidade ? ' ' + unidade : '');
    return '<article><span>' + titulo + '</span><strong>' + texto + '</strong></article>';
  }).join('');
  const diasHtml = relatorio.serie.map((dia) => '<tr><td>' + formatarData(dia.data) + '</td><td>' + dia.calorias +
    '</td><td>' + dia.aguaMl + '</td><td>' + (dia.peso === null ? '—' : formatarNumeroRelatorio(dia.peso)) +
    '</td><td>' + dia.sessoesConcluidas + '/' + dia.sessoes + '</td></tr>').join('');
  const volumeHtml = relatorio.volumePorGrupo.map((grupo) => '<li><span>' + escaparHtml(grupo.grupoMuscular) +
    '</span><strong>' + formatarNumeroRelatorio(grupo.volumeKg) + ' kg</strong></li>').join('');

  return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<style>body{font-family:Arial,sans-serif;color:#17212b;padding:24px}h1{color:#087f75}p{color:#52616b}.grade{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:20px 0}.grade article{border:1px solid #d9e1e3;border-radius:10px;padding:12px}.grade span{display:block;color:#52616b;font-size:12px}.grade strong{display:block;margin-top:6px;font-size:18px}table{width:100%;border-collapse:collapse;margin:16px 0}th,td{text-align:left;border-bottom:1px solid #d9e1e3;padding:8px;font-size:12px}ul{padding-left:0;list-style:none}li{display:flex;justify-content:space-between;padding:8px;border-bottom:1px solid #d9e1e3}@media print{body{padding:0}}</style></head><body>' +
    '<h1>System Fitness · Relatório</h1><p>Período: ' + formatarData(relatorio.inicio) + ' a ' + formatarData(relatorio.fim) +
    ' · ' + relatorio.periodoDias + ' dias</p><section class="grade">' + metricasHtml + '</section>' +
    '<h2>Resumo diário</h2><table><thead><tr><th>Data</th><th>Calorias</th><th>Água (ml)</th><th>Peso (kg)</th><th>Séries</th></tr></thead><tbody>' +
    diasHtml + '</tbody></table><h2>Volume por grupo muscular</h2><ul>' + volumeHtml + '</ul></body></html>';
}
