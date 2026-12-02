import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = { getAllAsync: vi.fn() };
vi.mock('./db', () => ({ getDb: async () => db }));
vi.mock('./health', () => ({ getHealth: vi.fn(async () => ({ avgIncome: 4_000_000, avgExpense: 2_000_000, liquid: 3_000_000 })) }));
vi.mock('./recurring', () => ({
  listRecurring: vi.fn(async () => [
    { id: 'a', name: 'Arriendo', amount: 1_000_000, day_of_month: 5, category_id: null },
    { id: 'b', name: 'Netflix', amount: 40_000, day_of_month: 15, category_id: null },
  ]),
}));

import { getAnnualFixed, getAntReport, getEmergencyBase, planEmergency } from './habits';

beforeEach(() => db.getAllAsync.mockReset());

describe('habits', () => {
  it('gastos hormiga: agrupa y proyecta', async () => {
    const rows = Array.from({ length: 9 }, () => ({ merchant: 'Tinto', amount: 3_000, occurred_at: 0 }));
    db.getAllAsync.mockResolvedValueOnce(rows);
    const r = await getAntReport(90, 90 * 86_400_000);
    expect(r.groups[0]).toMatchObject({ merchant: 'Tinto', count: 9, total: 27_000 });
    expect(r.monthly).toBe(9_000);
    expect(db.getAllAsync.mock.calls[0]?.[1]).toEqual([20_000, 0]);
  });
  it('costo anual de gastos fijos con peso sobre ingresos', async () => {
    const r = await getAnnualFixed();
    expect(r).toMatchObject({ monthly: 1_040_000, annual: 12_480_000, avgIncome: 4_000_000 });
    expect(r.share).toBeCloseTo(0.26);
  });
  it('base y plan de fondo de emergencia', async () => {
    const base = await getEmergencyBase();
    expect(base).toEqual({ avgExpense: 2_000_000, liquid: 3_000_000, free: 2_000_000 });
    expect(planEmergency(base, 6, 1_000_000)).toMatchObject({ target: 12_000_000, missing: 9_000_000, monthsToReach: 9 });
  });
});