import { describe, expect, it } from 'vitest';
import { eaToMonthly, loanPayment, loanSchedule, monthlyToEa, nominalToMonthly } from './loan';

describe('conversion de tasas', () => {
  it('ida y vuelta', () => {
    expect(monthlyToEa(eaToMonthly(0.2))).toBeCloseTo(0.2, 10);
    expect(eaToMonthly(0)).toBe(0);
    expect(nominalToMonthly(0.24)).toBeCloseTo(0.02, 10);
  });
});

describe('loanPayment', () => {
  it('sin interes', () => expect(loanPayment(1200, 0, 12)).toBe(100));
  it('con interes (1.000.000 al 2 % mensual a 12 meses)', () => expect(loanPayment(1_000_000, 0.02, 12)).toBe(94_560));
});

describe('loanSchedule', () => {
  it('termina en saldo cero en el plazo pactado', () => {
    const r = loanSchedule(1_000_000, 0.02, 12);
    expect(r.months).toBe(12);
    expect(r.rows.at(-1)?.balance).toBe(0);
    expect(r.totalPaid).toBe(1_000_000 + r.totalInterest);
    expect(r.totalInterest).toBeGreaterThan(130_000);
    expect(r.totalInterest).toBeLessThan(140_000);
  });
  it('el abono extra acorta el plazo y reduce intereses', () => {
    const base = loanSchedule(1_000_000, 0.02, 12);
    const fast = loanSchedule(1_000_000, 0.02, 12, 50_000);
    expect(fast.months).toBeLessThan(base.months);
    expect(fast.totalInterest).toBeLessThan(base.totalInterest);
    expect(fast.rows.at(-1)?.balance).toBe(0);
  });
  it('sin interes', () => {
    const r = loanSchedule(1200, 0, 12);
    expect(r).toMatchObject({ payment: 100, months: 12, totalInterest: 0 });
  });
});