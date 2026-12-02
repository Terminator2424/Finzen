import { describe, expect, it, vi } from 'vitest';

vi.mock('./health', () => ({ getHealth: vi.fn(async () => ({ liquid: 5_000_000, avgIncome: 3_000_000, avgExpense: 2_000_000 })) }));
vi.mock('./planning', () => ({ getCashflow: vi.fn(async () => ({ lowest: { date: '2026-12-10', balance: 4_000_000 } })) }));

import { getFinanceState } from './affordability';

describe('getFinanceState', () => {
  it('combina salud y flujo de caja', async () => {
    expect(await getFinanceState()).toEqual({ liquid: 5_000_000, lowestNext30: 4_000_000, freeMonthly: 1_000_000, avgExpense: 2_000_000 });
  });
});