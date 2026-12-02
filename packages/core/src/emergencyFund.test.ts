import { describe, expect, it } from 'vitest';
import { emergencyPlan } from './emergencyFund';

describe('emergencyPlan', () => {
  it('calcula meta, faltante y meses para llegar', () => {
    const p = emergencyPlan(2_000_000, 3_000_000, 6, 500_000);
    expect(p).toMatchObject({ target: 12_000_000, missing: 9_000_000, monthsToReach: 18, done: false });
    expect(p.coverageMonths).toBeCloseTo(1.5);
  });
  it('ya cumplido', () => {
    expect(emergencyPlan(1_000_000, 7_000_000, 6, 0)).toMatchObject({ missing: 0, monthsToReach: 0, done: true });
  });
  it('sin ahorro mensual no hay fecha; sin gastos no hay cobertura', () => {
    expect(emergencyPlan(1_000_000, 0, 3, 0).monthsToReach).toBeNull();
    expect(emergencyPlan(0, 100, 3, 10)).toMatchObject({ target: 0, coverageMonths: null, monthsToReach: null, done: false });
  });
});