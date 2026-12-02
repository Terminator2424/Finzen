import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = { getAllAsync: vi.fn() };
vi.mock('./db', () => ({ getDb: async () => db }));
vi.mock('./transactions', () => ({
  monthTotals: vi.fn(async () => ({ income: 1_000_000, expense: 300_000, debtPayments: 0 })),
  listBudgetLines: vi.fn(async () => [
    { categoryId: 'a', name: 'Comida', amount: 500_000, spent: 300_000, threshold: 0.8 },
    { categoryId: 'b', name: 'Ocio', amount: 100_000, spent: 20_000, threshold: 0.8 },
    { categoryId: 'c', name: 'Taxi', amount: 50_000, spent: 60_000, threshold: 0.8 },
  ]),
}));

import { getMonthForecast, listStrategyDebts } from './forecast';

beforeEach(() => { db.getAllAsync.mockReset(); });

describe('getMonthForecast', () => {
  it('proyecta el gasto y ordena por riesgo', async () => {
    const f = await getMonthForecast('2026-12-10');
    expect(f).toMatchObject({ month: '2026-12', day: 10, daysInMonth: 31, income: 1_000_000, expense: 300_000 });
    expect(f.projectedExpense).toBe(930_000);
    expect(f.savingsRate).toBeCloseTo(0.7);
    expect(f.lines.map((l) => l.name)).toEqual(['Taxi', 'Comida', 'Ocio']);
    expect(f.lines.map((l) => l.pace.status)).toEqual(['over', 'will_exceed', 'ok']);
  });
});

describe('listStrategyDebts', () => {
  it('usa la cuota real o estima una', async () => {
    db.getAllAsync.mockResolvedValueOnce([
      { id: 'a', name: 'Prestamo', balance: 1_000_000, monthly_rate: 0.02, monthly_payment: 80_000 },
      { id: 'b', name: 'Tarjeta', balance: 500_000, monthly_rate: 0.02, monthly_payment: null },
    ]);
    const rows = await listStrategyDebts();
    expect(rows[0]).toMatchObject({ minPayment: 80_000, estimated: false, monthlyRate: 0.02 });
    expect(rows[1]).toMatchObject({ minPayment: 15_000, estimated: true });
  });
});