import { base64EmBytes, bytesParaBase64, dataFotoParaISO, formatarDataFoto, MAX_FOTO_BYTES } from './photos';

describe('fotos de progresso', () => {
  it('converte bytes da resposta privada para Base64 sem depender do DOM', () => {
    expect(bytesParaBase64(new Uint8Array([77, 97, 110]).buffer)).toBe('TWFu');
    expect(bytesParaBase64(new Uint8Array([77, 97]).buffer)).toBe('TWE=');
    expect(bytesParaBase64(new Uint8Array([77]).buffer)).toBe('TQ==');
    expect(bytesParaBase64(new ArrayBuffer(0))).toBe('');
  });

  it('formata e valida a data digitada, rejeitando dias inexistentes', () => {
    expect(formatarDataFoto('09122026')).toBe('09/12/2026');
    expect(formatarDataFoto('09/12/2026')).toBe('09/12/2026');
    expect(dataFotoParaISO('09/12/2026')).toBe('2026-12-09');
    expect(dataFotoParaISO('31/02/2026')).toBeNull();
  });

  it('calcula o tamanho real após decodificar Base64 para aplicar o limite do backend', () => {
    expect(base64EmBytes('TWFu')).toBe(3);
    expect(base64EmBytes('TWE=')).toBe(2);
    expect(base64EmBytes('TQ==')).toBe(1);
    expect(MAX_FOTO_BYTES).toBe(1_572_864);
  });
});
