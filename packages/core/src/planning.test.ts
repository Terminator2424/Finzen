import { describe, expect, it } from 'vitest';
import { addDays, dateInMonth, goalProgress, monthlyOccurrences, projectCashflow, shouldApplyRecurring } from './planning';

describe('dateInMonth', () => {
  it('recorta al último día del mes', () => {
    expect(dateInMonth('2026-02', 31)).toBe('2026-02-28');
    expect(dateInMonth('2028-02', 31)).toBe('2028-02-29');
    expect(dateInMonth('2026-11', 15)).toBe('2026-11-15');
  });
});

describe('shouldApplyRecurring', () => {
  const r = { dayOfMonth: 15, lastAppliedMonth: null, autoRegister: true };
  it('espera al día de cobro', () => {
    expect(shouldApplyRecurring(r, '2026-12-14')).toBe(false);
    expect(shouldApplyRecurring(r, '2026-12-15')).toBe(true);
    expect(shouldApplyRecurring(r, '2026-12-28')).toBe(true);
  });
  it('no repite en el mismo mes y respeta el interruptor', () => {
    expect(shouldApplyRecurring({ ...r, lastAppliedMonth: '2026-12' }, '2026-12-20')).toBe(false);
    expect(shouldApplyRecurring({ ...r, lastAppliedMonth: '2026-11' }, '2026-12-20')).toBe(true);
    expect(shouldApplyRecurring({ ...r, autoRegister: false }, '2026-12-20')).toBe(false);
  });
  it('día 31 en un mes corto se cobra el último día', () => {
    expect(shouldApplyRecurring({ ...r, dayOfMonth: 31 }, '2026-02-27')).toBe(false);
    expect(shouldApplyRecurring({ ...r, dayOfMonth: 31 }, '2026-02-28')).toBe(true);
  });
});

describe('goalProgress', () => {
  it('meta cumplida', () => {
    expect(goalProgress({ target: 100, saved: 150, dueDate: null }, '2026-12-01').status).toBe('done');
  });
  it('sin fecha', () => {
    const g = goalProgress({ target: 1000, saved: 250, dueDate: null }, '2026-12-01');
    expect(g).toMatchObject({ status: 'no_date', remaining: 750, ratio: 0.25, monthlyNeeded: null });
  });
  it('calcula el aporte mensual', () => {
    const g = goalProgress({ target: 1_200_000, saved: 0, dueDate: '2027-06-01' }, '2026-12-01');
    expect(g.monthsLeft).toBe(6);
    expect(g.monthlyNeeded).toBe(200_000);
  });
  it('vencida', () => {
    expect(goalProgress({ target: 100, saved: 10, dueDate: '2026-11-01' }, '2026-12-01').status).toBe('late');
  });
  it('menos de un mes cuenta como un mes', () => {
    expect(goalProgress({ target: 100, saved: 0, dueDate: '2026-12-10' }, '2026-12-01').monthsLeft).toBe(1);
  });
});

describe('monthlyOccurrences', () => {
  it('lista las fechas dentro de la ventana', () => {
    expect(monthlyOccurrences(15, '2026-12-01', 60)).toEqual(['2026-12-15', '2027-01-15']);
  });
  it('excluye fechas ya pasadas del mes', () => {
    expect(monthlyOccurrences(5, '2026-12-10', 30)).toEqual(['2027-01-05']);
  });
});

describe('projectCashflow', () => {
  it('aplica eventos y detecta el faltante', () => {
    const cf = projectCashflow(100_000, [
      { date: '2026-12-05', amount: -80_000, label: 'Arriendo' },
      { date: '2026-12-10', amount: -50_000, label: 'Cuota' },
      { date: '2026-12-20', amount: 200_000, label: 'Cobro' },
      { date: '2027-03-01', amount: -1, label: 'fuera de ventana' },
    ], '2026-12-01', 30);
    expect(cf.firstShortfall).toBe('2026-12-10');
    expect(cf.lowest).toEqual({ date: '2026-12-10', balance: -30_000 });
    expect(cf.end).toBe(170_000);
    expect(cf.events).toHaveLength(3);
    expect(cf.points).toHaveLength(31);
  });
  it('sin eventos el saldo no cambia', () => {
    const cf = projectCashflow(50, [], '2026-12-01', 10);
    expect(cf.end).toBe(50);
    expect(cf.firstShortfall).toBeNull();
  });
  it('addDays cruza fin de año', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
  });
});