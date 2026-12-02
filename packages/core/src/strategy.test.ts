import { describe, expect, it } from 'vitest';
import { compareStrategies, simulateStrategy, type StrategyDebt } from './strategy';
import { budgetPace, daysInMonthOf, projectMonthEnd, savingsRate } from './forecast';

const debts: StrategyDebt[] = [
  { id: 'a', name: 'Tarjeta', balance: 1_000_000, monthlyRate: 0.025, minPayment: 50_000 },
  { id: 'b', name: 'Prestamo', balance: 300_000, monthlyRate: 0.01, minPayment: 30_000 },
];

describe('simulateStrategy', () => {
  it('sin deudas termina en 0 meses', () => {
    expect(simulateStrategy([], 100, 'avalanche')).toMatchObject({ months: 0, neverPaysOff: false, order: [] });
  });
  it('liquida todo y registra el orden', () => {
    const r = simulateStrategy(debts, 100_000, 'snowball');
    expect(r.neverPaysOff).toBe(false);
    expect(r.months).toBeGreaterThan(0);
    expect(r.order.map((o) => o.id)).toEqual(['b', 'a']);
    expect(r.totalInterest).toBeGreaterThan(0);
  });
  it('mas aporte extra = menos meses e intereses', () => {
    const lento = simulateStrategy(debts, 0, 'avalanche');
    const rapido = simulateStrategy(debts, 200_000, 'avalanche');
    expect(rapido.months).toBeLessThan(lento.months);
    expect(rapido.totalInterest).toBeLessThan(lento.totalInterest);
  });
  it('detecta cuando nunca se paga', () => {
    const r = simulateStrategy([{ id: 'x', name: 'x', balance: 1_000_000, monthlyRate: 0.05, minPayment: 10_000 }], 0, 'avalanche');
    expect(r.neverPaysOff).toBe(true);
    expect(r.months).toBe(0);
  });
});

describe('compareStrategies', () => {
  it('la avalancha no paga mas intereses que la bola de nieve', () => {
    const c = compareStrategies(debts, 100_000);
    expect(c.interestDifference).toBeGreaterThanOrEqual(0);
    expect(c.avalanche.order).toHaveLength(2);
  });
});

describe('forecast', () => {
  it('proyecta el gasto a fin de mes', () => {
    expect(projectMonthEnd(300_000, 10, 30)).toBe(900_000);
    expect(projectMonthEnd(100, 0, 30)).toBe(100);
    expect(projectMonthEnd(100, 40, 30)).toBe(100);
  });
  it('tasa de ahorro', () => {
    expect(savingsRate(1000, 750)).toBe(0.25);
    expect(savingsRate(0, 100)).toBeNull();
    expect(savingsRate(1000, 1200)).toBeCloseTo(-0.2);
  });
  it('ritmo del presupuesto', () => {
    expect(budgetPace(0, 0, 10, 30).status).toBe('no_budget');
    expect(budgetPace(600, 500, 10, 30).status).toBe('over');
    expect(budgetPace(300, 500, 10, 30).status).toBe('will_exceed');
    expect(budgetPace(100, 500, 10, 30).status).toBe('ok');
    expect(budgetPace(300, 500, 3, 30).status).toBe('ok');
  });
  it('dias del mes', () => {
    expect(daysInMonthOf('2026-02')).toBe(28);
    expect(daysInMonthOf('2028-02')).toBe(29);
    expect(daysInMonthOf('2026-12')).toBe(31);
  });
});