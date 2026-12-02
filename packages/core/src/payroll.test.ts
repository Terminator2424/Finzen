import { describe, expect, it } from 'vitest';
import { AUXILIO_TRANSPORTE_2026, SMMLV_2026, payrollBreakdown, solidarityRate } from './payroll';

describe('payrollBreakdown', () => {
  it('salario minimo: recibe auxilio y paga 8 %', () => {
    const r = payrollBreakdown({ salary: SMMLV_2026 });
    expect(r.transportAid).toBe(AUXILIO_TRANSPORTE_2026);
    expect(r.health).toBe(70_036);
    expect(r.pension).toBe(70_036);
    expect(r.solidarity).toBe(0);
    expect(r.net).toBe(SMMLV_2026 + AUXILIO_TRANSPORTE_2026 - 70_036 * 2);
  });
  it('sobre 2 SMMLV no hay auxilio', () => {
    expect(payrollBreakdown({ salary: 2 * SMMLV_2026 + 1 }).transportAid).toBe(0);
    expect(payrollBreakdown({ salary: 2 * SMMLV_2026 }).transportAid).toBe(AUXILIO_TRANSPORTE_2026);
  });
  it('provisiones de prestaciones', () => {
    const r = payrollBreakdown({ salary: 3_600_000 });
    expect(r.transportAid).toBe(0);
    expect(r.monthly).toEqual({ cesantias: 300_000, interesesCesantias: 36_000, prima: 300_000, vacaciones: 150_000 });
    expect(r.primaSemestral).toBe(1_800_000);
  });
  it('fondo de solidaridad desde 4 SMMLV', () => {
    const r = payrollBreakdown({ salary: 8_000_000 });
    expect(r.solidarity).toBe(80_000);
    expect(r.net).toBe(8_000_000 - 320_000 - 320_000 - 80_000);
  });
  it('salario cero o negativo', () => {
    expect(payrollBreakdown({ salary: -5 })).toMatchObject({ salary: 0, transportAid: 0, net: 0 });
  });
  it('escala del fondo', () => {
    const s = 1_000_000;
    expect([3.9, 4, 15.9, 16, 17, 18, 19, 20, 25].map((x) => solidarityRate(x * s, s))).toEqual([0, 0.01, 0.01, 0.012, 0.014, 0.016, 0.018, 0.02, 0.02]);
  });
});