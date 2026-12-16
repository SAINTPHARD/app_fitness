import { formatarHorario, horarioValido } from './meal-time';

describe('formato de horário de refeição', () => {
  it('insere os dois pontos enquanto o horário é digitado', () => {
    expect(formatarHorario('0830')).toBe('08:30');
    expect(formatarHorario('08:30')).toBe('08:30');
    expect(formatarHorario('083012')).toBe('08:30');
  });

  it('aceita horários no formato de 24 horas e o campo vazio', () => {
    expect(horarioValido('')).toBe(true);
    expect(horarioValido('00:00')).toBe(true);
    expect(horarioValido('23:59')).toBe(true);
  });

  it('rejeita horário incompleto ou fora da faixa', () => {
    expect(horarioValido('8:00')).toBe(false);
    expect(horarioValido('24:00')).toBe(false);
    expect(horarioValido('12:60')).toBe(false);
  });
});
