import { describe, expect, it } from 'vitest';
import { healthReport } from './health';

describe('healthReport', () => {
  it('sin datos', () => {
    const r = healthReport({ avgIncome: 0, avgExpense: 0, liquid: 0, monthlyDebtPayments: 0 });
    expect(r).toMatchObject({ score: null, level: 'sin_datos', weakest: null });
  });
  it('situacion excelente', () => {
    const r = healthReport({ avgIncome: 5_000_000, avgExpense: 3_000_000, liquid: 20_000_000, monthlyDebtPayments: 300_000 });
    expect(Math.round((r.savingsRate ?? 0) * 100)).toBe(40);
    expect(Math.round((r.emergencyMonths ?? 0) * 10)).toBe(67);
    expect(r.score).toBe(100);
    expect(r.level).toBe('excelente');
  });
  it('situacion critica y detecta el punto mas debil', () => {
    const r = healthReport({ avgIncome: 2_000_000, avgExpense: 2_200_000, liquid: 0, monthlyDebtPayments: 1_100_000 });
    expect(r.scores).toEqual({ savings: 0, emergency: 0, debt: 0 });
    expect(r.level).toBe('critica');
  });
  it('mejorable: ahorra poco pero sin deudas', () => {
    const r = healthReport({ avgIncome: 3_000_000, avgExpense: 2_850_000, liquid: 15_000_000, monthlyDebtPayments: 0 });
    expect(r.scores.debt).toBe(100);
    expect(r.scores.savings).toBe(25);
    expect(r.weakest).toBe('savings');
    expect(r.level).toBe('buena');
  });
  it('sin ingresos solo califica el fondo de emergencia', () => {
    const r = healthReport({ avgIncome: 0, avgExpense: 1_000_000, liquid: 3_000_000, monthlyDebtPayments: 0 });
    expect(r.scores).toEqual({ savings: null, emergency: 50, debt: null });
    expect(r.score).toBe(50);
    expect(r.level).toBe('mejorable');
  });
});