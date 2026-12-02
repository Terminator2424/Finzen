import { describe, expect, it, vi } from 'vitest';

vi.mock('./transactions', () => ({
  monthTotals: vi.fn(async (m: string) => (m === '2026-12' ? { income: 2000, expense: 1000, debtPayments: 0 } : { income: 0, expense: 0, debtPayments: 0 })),
  spendingByCategory: vi.fn(async () => [{ categoryId: 'c1', name: 'Comida', total: 700 }, { categoryId: 'c2', name: 'Ocio', total: 300 }]),
}));

import { getMonthSummary } from './monthSummary';

describe('getMonthSummary', () => {
  it('arma el resumen sin mes anterior', async () => {
    const s = await getMonthSummary('2026-12');
    expect(s).toMatchObject({ month: '2026-12', income: 2000, expense: 1000, saved: 1000, expenseChange: null });
    expect(s.topCategories[0]).toMatchObject({ name: 'Comida', total: 700 });
    expect(s.highlights[0]).toBe('Ahorraste el 50 % de tus ingresos.');
  });
});