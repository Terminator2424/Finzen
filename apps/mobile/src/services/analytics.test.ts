import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = { getAllAsync: vi.fn(), getFirstAsync: vi.fn() };
vi.mock('./db', () => ({ getDb: async () => db }));
vi.mock('./transactions', () => ({
  monthTotals: vi.fn(async (m: string) => (m === '2026-01' ? { income: 1000, expense: 600, debtPayments: 0 } : m === '2026-02' ? { income: 1000, expense: 900, debtPayments: 0 } : { income: 0, expense: 0, debtPayments: 0 })),
  spendingByCategory: vi.fn(async () => [{ categoryId: 'a', name: 'Arriendo', total: 400 }, { categoryId: 'b', name: 'Ocio', total: 100 }]),
  listBudgetLines: vi.fn(async () => []),
}));

import * as tx from './transactions';
import { getDailyNow, getRuleReport, getTopMerchants, getWeekdayPattern, getYear } from './analytics';

beforeEach(() => { db.getAllAsync.mockReset(); db.getFirstAsync.mockReset(); });

describe('analytics', () => {
  it('regla 50/30/20 usa ingresos y categorias del mes', async () => {
    const r = await getRuleReport('2026-01');
    expect(r.month).toBe('2026-01');
    expect(r.needs.amount).toBe(400);
    expect(r.wants.amount).toBe(100);
    expect(r.savings.amount).toBe(500);
  });
  it('patron por dia de la semana', async () => {
    db.getAllAsync.mockResolvedValueOnce([{ amount: 100, occurred_at: Date.UTC(2026, 11, 5, 17) }]);
    const p = await getWeekdayPattern(90, Date.UTC(2026, 11, 6));
    expect(p.priciest?.name).toBe('Sábado');
    expect(db.getAllAsync.mock.calls[0]?.[1]).toEqual([Date.UTC(2026, 11, 6) - 90 * 86_400_000]);
  });
  it('gasto diario: sin presupuestos devuelve null', async () => {
    expect(await getDailyNow('2026-12-11')).toBeNull();
  });
  it('gasto diario: calcula con presupuestos y lo gastado hoy', async () => {
    vi.mocked(tx.listBudgetLines).mockResolvedValueOnce([
      { categoryId: 'a', name: 'A', amount: 2_000_000, spent: 900_000, threshold: 0.8 },
      { categoryId: 'b', name: 'B', amount: 1_100_000, spent: 190_000, threshold: 0.8 },
    ]);
    db.getFirstAsync.mockResolvedValueOnce({ s: 90_000 });
    const v = await getDailyNow('2026-12-11');
    expect(v).toMatchObject({ budgetTotal: 3_100_000, spentMonth: 1_090_000, spentToday: 90_000 });
    expect(v?.allowance).toMatchObject({ perDay: 100_000, leftToday: 10_000 });
    const [from, to] = db.getFirstAsync.mock.calls[0]?.[1] as number[];
    expect(to - (from as number)).toBe(86_400_000);
  });
  it('gasto diario: sin gastos hoy cuenta cero', async () => {
    vi.mocked(tx.listBudgetLines).mockResolvedValueOnce([{ categoryId: 'a', name: 'A', amount: 300, spent: 0, threshold: 0.8 }]);
    db.getFirstAsync.mockResolvedValueOnce(null);
    expect((await getDailyNow('2026-12-01'))?.spentToday).toBe(0);
  });
  it('comercios con su porcentaje', async () => {
    db.getAllAsync.mockResolvedValueOnce([{ merchant: 'Rappi', total: 300, n: 5 }]);
    db.getFirstAsync.mockResolvedValueOnce({ s: 1000 });
    expect(await getTopMerchants(30, 0)).toEqual([{ merchant: 'Rappi', total: 300, count: 5, share: 0.3 }]);
  });
  it('comercios sin gasto total no divide por cero', async () => {
    db.getAllAsync.mockResolvedValueOnce([{ merchant: 'X', total: 0, n: 1 }]);
    db.getFirstAsync.mockResolvedValueOnce(null);
    expect((await getTopMerchants(30, 0))[0]?.share).toBe(0);
  });
  it('resumen del anio', async () => {
    const y = await getYear(2026);
    expect(y).toMatchObject({ year: 2026, income: 2000, expense: 1500, saved: 500 });
    expect(y.best?.month).toBe('2026-01');
  });
});