import { beforeEach, describe, expect, it, vi } from 'vitest';

const spending: Record<string, { categoryId: string; name: string; total: number }[]> = {
  '2026-11': [{ categoryId: 'a', name: 'Comida', total: 600_000 }, { categoryId: 'b', name: 'Ocio', total: 90_000 }],
  '2026-10': [{ categoryId: 'a', name: 'Comida', total: 640_000 }],
  '2026-09': [{ categoryId: 'a', name: 'Comida', total: 620_000 }, { categoryId: 'b', name: 'Ocio', total: 110_000 }],
};
vi.mock('./transactions', () => ({
  spendingByCategory: vi.fn(async (m: string) => spending[m] ?? []),
  budgetAmounts: vi.fn(async () => new Map<string, number>()),
  setBudget: vi.fn(async () => undefined),
}));

import * as tx from './transactions';
import { applySuggestions, getBudgetSuggestions } from './budgetSuggest';

beforeEach(() => vi.clearAllMocks());

describe('getBudgetSuggestions', () => {
  it('arma el historial de 3 meses por categoria', async () => {
    const r = await getBudgetSuggestions('2026-12');
    expect(r.map((s) => s.name)).toEqual(['Comida', 'Ocio']);
    expect(r[0]).toMatchObject({ average: 620_000, suggested: 690_000, current: null });
    expect(r[1]).toMatchObject({ average: 100_000, suggested: 110_000 });
  });
});

describe('applySuggestions', () => {
  it('guarda cada presupuesto', async () => {
    const n = await applySuggestions([{ categoryId: 'a', name: 'Comida', average: 1, suggested: 690_000, current: null }]);
    expect(n).toBe(1);
    expect(tx.setBudget).toHaveBeenCalledWith('a', 690_000);
  });
});