import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = { getAllAsync: vi.fn(), getFirstAsync: vi.fn() };
vi.mock('./db', () => ({ getDb: async () => db }));
vi.mock('./repo', () => ({ uid: () => 'id', writeRow: vi.fn(), patchRow: vi.fn(), softDelete: vi.fn() }));
vi.mock('./transactions', () => ({ createTransaction: vi.fn(), createTransfer: vi.fn(), deleteTransaction: vi.fn(), budgetCarryover: vi.fn() }));

import { getCashflow } from './planning';

beforeEach(() => { db.getAllAsync.mockReset(); db.getFirstAsync.mockReset(); });

describe('flujo de caja con ingresos fijos', () => {
  it('suma los ingresos programados y evita el saldo negativo', async () => {
    db.getFirstAsync.mockResolvedValueOnce({ s: 100_000 });
    db.getAllAsync
      .mockResolvedValueOnce([{ name: 'Arriendo', amount: 300_000, day_of_month: 5 }])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ name: 'Sueldo', amount: 2_000_000, day_of_month: 1 }]);
    const cf = await getCashflow(30, '2026-12-01');
    expect(cf.events.map((e) => [e.label, e.amount])).toEqual([['Sueldo', 2_000_000], ['Arriendo', -300_000]]);
    expect(cf.firstShortfall).toBeNull();
    expect(cf.end).toBe(1_800_000);
  });
});