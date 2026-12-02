import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = { getFirstAsync: vi.fn() };
vi.mock('./db', () => ({ getDb: async () => db }));
const totals: Record<string, { income: number; expense: number; debtPayments: number }> = {
  '2026-12': { income: 3_000_000, expense: 2_000_000, debtPayments: 0 },
  '2026-11': { income: 3_000_000, expense: 2_400_000, debtPayments: 0 },
  '2026-10': { income: 0, expense: 0, debtPayments: 0 },
};
vi.mock('./transactions', () => ({
  monthTotals: vi.fn(async (m: string) => totals[m] ?? { income: 0, expense: 0, debtPayments: 0 }),
}));

import { getHealth } from './health';

beforeEach(() => db.getFirstAsync.mockReset());

describe('getHealth', () => {
  it('promedia los meses con datos y calcula indicadores', async () => {
    db.getFirstAsync.mockResolvedValueOnce({ s: 6_600_000 }).mockResolvedValueOnce({ s: 600_000 });
    const h = await getHealth('2026-12');
    expect(h).toMatchObject({ monthsUsed: 2, avgIncome: 3_000_000, avgExpense: 2_200_000, liquid: 6_600_000, monthlyDebtPayments: 600_000 });
    expect(h.emergencyMonths).toBe(3);
    expect(h.level).not.toBe('sin_datos');
  });
  it('sin movimientos ni cuentas no hay puntaje', async () => {
    db.getFirstAsync.mockResolvedValueOnce({ s: null }).mockResolvedValueOnce({ s: null });
    const h = await getHealth('2025-01');
    expect(h).toMatchObject({ monthsUsed: 0, liquid: 0, score: null, level: 'sin_datos' });
  });
});