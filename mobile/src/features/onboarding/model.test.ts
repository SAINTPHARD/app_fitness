import { calcularImc, formatarNascimento, metasValidas, obterIdade, perfilCompleto, prepararPerfil, sugerirMetas } from './model';
import type { Rascunho } from './model';

const rascunho: Rascunho = {
  objetivo: 'MANTER', atividade: 'SEDENTARIO', diasTreino: ['SEG'], sexo: 'M',
  nascimento: '02/11/1995', pais: ' Brasil ', altura: '180', peso: '75,5', pesoAlvo: '',
};

it('valida a data real e só conta o aniversário quando ele chega', () => {
  const hoje = new Date(2026, 10, 1);
  expect(formatarNascimento('02111995')).toBe('02/11/1995');
  expect(obterIdade('02/11/1995', hoje)).toBe(30);
  expect(obterIdade('01/11/1995', hoje)).toBe(31);
  expect(obterIdade('29/02/2025', hoje)).toBeNull();
  expect(obterIdade('31/04/1995', hoje)).toBeNull();
  expect(obterIdade('01/01/2030', hoje)).toBeNull();
});

it('separa os dados da API das preferências do aparelho e aceita vírgula decimal', () => {
  const dados = prepararPerfil(rascunho);
  expect(dados?.metricas).toMatchObject({ peso: 75.5, altura: 180, objetivo: 'MANTER' });
  expect(dados?.metricas).not.toHaveProperty('nascimento');
  expect(dados?.preferencias).toEqual({ nivelAtividade: 'SEDENTARIO', diasTreino: ['SEG'], pais: 'Brasil', pesoAlvo: null });
  expect(prepararPerfil({ ...rascunho, altura: '1,80' })).toBeNull();
  expect(prepararPerfil({ ...rascunho, peso: '75kg' })).toBeNull();
  expect(prepararPerfil({ ...rascunho, pesoAlvo: '301' })).toBeNull();
});

it('deriva metas inteiras e IMC com altura em metros', () => {
  const metricas = { peso: 75, altura: 180, idade: 30, sexo: 'M', objetivo: 'MANTER' } as const;
  const metas = sugerirMetas(metricas, 'SEDENTARIO');
  expect(metas).toEqual({ calorias: 2076, proteinas: 150, carboidratos: 216, gorduras: 68, aguaMl: 2650 });
  expect(metas && metasValidas({ ...metas, carboidratos: 1501 })).toBe(false);
  expect(sugerirMetas({ ...metricas, idade: 17 }, 'SEDENTARIO')).toBeNull();
  expect(calcularImc(75, 180)).toBeCloseTo(23.15);
});

it('exige um objetivo real mesmo quando as outras métricas já têm os valores padrão da API', () => {
  const usuario = { id: 1, nome: 'Teste', email: 'teste@example.test' };
  const metricas = { idade: 25, peso: 70, altura: 170, sexo: 'M' } as const;
  expect(perfilCompleto({ ...usuario, metricas: { ...metricas, objetivo: null } })).toBe(false);
  expect(perfilCompleto({ ...usuario, metricas: { ...metricas, objetivo: 'MANTER' } })).toBe(true);
});
