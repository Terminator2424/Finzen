import { describe, expect, it } from 'vitest';
import { canAfford, purchasePlan, type FinanceState } from './affordability';

const rich: FinanceState = { liquid: 10_000_000, lowestNext30: 8_000_000, freeMonthly: 1_000_000, avgExpense: 2_000_000 };

describe('purchasePlan', () => {
  it('de contado', () => {
    expect(purchasePlan({ price: 500, installments: 1, monthlyRate: 0.02 })).toEqual({ monthlyPayment: 500, totalCost: 500, interest: 0 });
  });
  it('a cuotas sin interes', () => {
    expect(purchasePlan({ price: 1200, installments: 12, monthlyRate: 0 })).toEqual({ monthlyPayment: 100, totalCost: 1200, interest: 0 });
  });
  it('a cuotas con interes (sistema frances)', () => {
    const p = purchasePlan({ price: 1_000_000, installments: 12, monthlyRate: 0.02 });
    expect(p.monthlyPayment).toBe(94_560);
    expect(p.interest).toBeGreaterThan(100_000);
  });
});

describe('canAfford', () => {
  it('de contado: si cabe', () => {
    expect(canAfford({ price: 500_000, installments: 1, monthlyRate: 0 }, rich)).toMatchObject({ verdict: 'si' });
  });
  it('de contado: no si deja el saldo en negativo', () => {
    const r = canAfford({ price: 9_000_000, installments: 1, monthlyRate: 0 }, rich);
    expect(r.verdict).toBe('no');
    expect(r.reasons[0]).toContain('30 días');
  });
  it('de contado: cuidado si deja menos de 3 meses de colchon', () => {
    const r = canAfford({ price: 5_000_000, installments: 1, monthlyRate: 0 }, rich);
    expect(r.verdict).toBe('cuidado');
  });
  it('a cuotas: no si no te sobra plata o la cuota supera lo que sobra', () => {
    expect(canAfford({ price: 1_000_000, installments: 6, monthlyRate: 0 }, { ...rich, freeMonthly: 0 }).verdict).toBe('no');
    expect(canAfford({ price: 3_600_000, installments: 3, monthlyRate: 0 }, rich).verdict).toBe('no');
  });
  it('a cuotas: cuidado si la cuota pasa la mitad o el interes es muy alto', () => {
    expect(canAfford({ price: 3_600_000, installments: 6, monthlyRate: 0 }, rich).verdict).toBe('cuidado');
    const r = canAfford({ price: 1_000_000, installments: 24, monthlyRate: 0.03 }, { ...rich, freeMonthly: 5_000_000 });
    expect(r.verdict).toBe('cuidado');
    expect(r.reasons.some((x) => x.includes('intereses'))).toBe(true);
  });
  it('a cuotas: si cabe', () => {
    const r = canAfford({ price: 600_000, installments: 6, monthlyRate: 0 }, rich);
    expect(r.verdict).toBe('si');
    expect(r.reasons).toEqual(['Cabe en tu presupuesto sin comprometer tus próximos pagos.']);
  });
});