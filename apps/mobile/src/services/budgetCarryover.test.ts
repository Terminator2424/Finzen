import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = { getAllAsync: vi.fn(), getFirstAsync: vi.fn() };
vi.mock('./db', () => ({ getDb: async () => db }));
vi.mock('./debts', () => ({ insertPlan: vi.fn() }));
vi.mock('./repo', () => ({
  adjustAccount: vi.fn(), patchRow: vi.fn(), softDelete: vi.fn(), uid: () => 'id', writeRow: vi.fn(), getOrCreateDefaultAccount: vi.fn(),
}));

import { budgetCarryover, listBudgetLines } from './transactions';

const BUDGETS = [{ category_id: 'a', amount: 500_000 }, { category_id: 'b', amount: 500_000 }];
const LISTING = [
  { category_id: 'a', name: 'Comida', amount: 500_000, alert_threshold: 0.8 },
  { category_id: 'b', name: 'Ocio', amount: 500_000, alert_threshold: 0.8 },
];
const route = (spend: { categoryId: string; name: string; total: number }[]) => async (sql: string) => {
  if (sql.includes('FROM transactions')) return spend;
  if (sql.includes('JOIN categories')) return LISTING;
  if (sql.includes('FROM budgets')) return BUDGETS;
  if (sql.includes('FROM transactions')) return spend;
  return [];
};

beforeEach(() => { db.getAllAsync.mockReset(); db.getFirstAsync.mockReset(); });

describe('budgetCarryover', () => {
  it('apagado: no arrastra nada y ni consulta', async () => {
    db.getFirstAsync.mockResolvedValue(null);
    expect((await budgetCarryover('2026-12')).size).toBe(0);
    expect(db.getAllAsync).not.toHaveBeenCalled();
  });
  it('encendido: solo arrastra lo que sobro', async () => {
    db.getFirstAsync.mockResolvedValue({ value: '1' });
    db.getAllAsync.mockImplementation(route([{ categoryId: 'a', name: 'Comida', total: 400_000 }, { categoryId: 'b', name: 'Ocio', total: 600_000 }]));
    const carry = await budgetCarryover('2026-12');
    expect(carry.get('a')).toBe(100_000);
    expect(carry.has('b')).toBe(false);
  });
});

describe('listBudgetLines', () => {
  it('suma el arrastre al presupuesto del mes', async () => {
    db.getFirstAsync.mockResolvedValue({ value: '1' });
    db.getAllAsync.mockImplementation(route([{ categoryId: 'a', name: 'Comida', total: 400_000 }]));
    const lines = await listBudgetLines('2026-12');
    expect(lines.find((l) => l.categoryId === 'a')).toMatchObject({ amount: 600_000, spent: 400_000 });
    expect(lines.find((l) => l.categoryId === 'b')).toMatchObject({ amount: 1_000_000, spent: 0 });
  });
  it('sin arrastre mantiene el presupuesto tal cual', async () => {
    db.getFirstAsync.mockResolvedValue(null);
    db.getAllAsync.mockImplementation(route([]));
    const lines = await listBudgetLines('2026-12');
    expect(lines.map((l) => l.amount)).toEqual([500_000, 500_000]);
  });
});