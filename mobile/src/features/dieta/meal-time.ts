export const HORARIOS_REFEICAO_PADRAO = [
  { label: 'Café da manhã', value: '08:00' },
  { label: 'Almoço', value: '12:00' },
  { label: 'Lanche', value: '16:00' },
  { label: 'Jantar', value: '20:00' },
] as const;

export function formatarHorario(value: string): string {
  const digitos = value.replace(/\D/g, '').slice(0, 4);
  return digitos.length > 2 ? `${digitos.slice(0, 2)}:${digitos.slice(2)}` : digitos;
}

export function horarioValido(value: string): boolean {
  if (!value) return true;
  const correspondencia = /^(\d{2}):(\d{2})$/.exec(value);
  if (!correspondencia) return false;
  const hora = Number(correspondencia[1]);
  const minuto = Number(correspondencia[2]);
  return hora <= 23 && minuto <= 59;
}
