import { camposMedidasDoRegistro, camposMedidasVazios, MEDIDAS_CAMPOS, validarCamposMedidas } from './measurements';

describe('medidas corporais', () => {
  it('inclui todos os campos suportados pelo backend', () => {
    expect(MEDIDAS_CAMPOS).toHaveLength(13);
    expect(camposMedidasVazios().panturrilhaEsquerda).toBe('');
  });

  it('converte vírgula decimal e mantém campos vazios como null', () => {
    const entrada = { ...camposMedidasVazios(), cintura: '82,5', gordura: '21' };
    expect(validarCamposMedidas(entrada)).toEqual({
      valores: expect.objectContaining({ cintura: 82.5, gordura: 21, torax: null, bracoDireito: null }),
      erro: null,
    });
  });

  it('rejeita valores fora das faixas definidas pelo serviço Spring', () => {
    expect(validarCamposMedidas({ ...camposMedidasVazios(), cintura: '20' }).erro).toContain('entre 30 e 200');
    expect(validarCamposMedidas({ ...camposMedidasVazios(), gordura: '71' }).erro).toContain('entre 2 e 70');
  });

  it('exige ao menos uma medida e preenche formulário ao editar registro', () => {
    expect(validarCamposMedidas(camposMedidasVazios()).erro).toContain('pelo menos uma');
    expect(camposMedidasDoRegistro({ cintura: 82, bracoDireito: 34 }).bracoDireito).toBe('34');
  });
});
