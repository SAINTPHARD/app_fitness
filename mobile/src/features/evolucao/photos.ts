export const MAX_FOTO_BYTES = 1_572_864;

export function formatarDataFoto(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

export function dataFotoParaISO(value: string): string | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  if (!match) return null;
  const dia = Number(match[1]);
  const mes = Number(match[2]);
  const ano = Number(match[3]);
  const date = new Date(Date.UTC(ano, mes - 1, dia));
  if (date.getUTCFullYear() !== ano || date.getUTCMonth() !== mes - 1 || date.getUTCDate() !== dia) return null;
  return `${String(ano).padStart(4, '0')}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}

export function base64EmBytes(value: string): number {
  const padding = value.endsWith('==') ? 2 : value.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor(value.length * 3 / 4) - padding);
}

export function bytesParaBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const encoded = new Uint8Array(Math.ceil(bytes.length / 3) * 4);
  let outputIndex = 0;
  for (let index = 0; index < bytes.length; index += 3) {
    const first = bytes[index] ?? 0;
    const second = bytes[index + 1];
    const third = bytes[index + 2];
    encoded[outputIndex++] = alphabet.charCodeAt(first >> 2);
    encoded[outputIndex++] = alphabet.charCodeAt(((first & 3) << 4) | ((second ?? 0) >> 4));
    encoded[outputIndex++] = second === undefined ? 61 : alphabet.charCodeAt(((second & 15) << 2) | ((third ?? 0) >> 6));
    encoded[outputIndex++] = third === undefined ? 61 : alphabet.charCodeAt(third & 63);
  }
  const chunks: string[] = [];
  for (let index = 0; index < encoded.length; index += 8192) {
    chunks.push(String.fromCharCode(...encoded.subarray(index, index + 8192)));
  }
  return chunks.join('');
}
