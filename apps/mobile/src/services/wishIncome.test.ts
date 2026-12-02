import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = { getAllAsync: vi.fn(), runAsync: vi.fn() };
vi.mock('./db', () => ({ getDb: async () => db }));
vi.mock('./repo', () => ({ uid: () => 'new-id' }));
vi.mock('./health', () => ({ getHealth: vi.fn(async () => ({ liquid: 8_000_000, avgIncome: 4_000_000, avgExpense: 2_000_000 })) }));

import { addIncome, deleteIncome, listIncome, totalIncome } from './income';
import { addWish, deleteWish, getWishPlan, listWishlist, markBought } from './wishlist';

beforeEach(() => { db.getAllAsync.mockReset(); db.runAsync.mockReset(); });

describe('ingresos fijos', () => {
  it('crea, valida, lista, suma y borra', async () => {
    await expect(addIncome(' ', 100, 5)).rejects.toThrow();
    await expect(addIncome('Sueldo', 0, 5)).rejects.toThrow();
    await expect(addIncome('Sueldo', 100, 32)).rejects.toThrow();
    await expect(addIncome('Sueldo', 100, 1.5)).rejects.toThrow();
    await addIncome(' Sueldo ', 1_500_000.4, 15);
    expect(db.runAsync).toHaveBeenCalledWith(expect.stringContaining('INSERT INTO income_sources'), ['new-id', 'Sueldo', 1_500_000, 15, expect.any(Number), expect.any(Number)]);
    db.getAllAsync.mockResolvedValueOnce([{ id: 'a', name: 'S', amount: 100, day_of_month: 1 }, { id: 'b', name: 'T', amount: 50, day_of_month: 15 }]);
    expect(totalIncome(await listIncome())).toBe(150);
    await deleteIncome('a');
    expect(db.runAsync).toHaveBeenLastCalledWith(expect.stringContaining('deleted_at'), [expect.any(Number), expect.any(Number), 'a']);
  });
});

describe('lista de deseos', () => {
  it('crea, valida, compra y borra', async () => {
    await expect(addWish('', 100, 1)).rejects.toThrow();
    await expect(addWish('TV', 0, 1)).rejects.toThrow();
    await addWish(' TV ', 2_000_000, 1);
    expect(db.runAsync).toHaveBeenCalledWith(expect.stringContaining('INSERT INTO wishlist'), ['new-id', 'TV', 2_000_000, 1, expect.any(Number), expect.any(Number)]);
    await markBought('w1');
    expect(db.runAsync).toHaveBeenLastCalledWith(expect.stringContaining('bought_at'), [expect.any(Number), expect.any(Number), 'w1']);
    await deleteWish('w1');
    expect(db.runAsync).toHaveBeenLastCalledWith(expect.stringContaining('deleted_at'), [expect.any(Number), expect.any(Number), 'w1']);
    db.getAllAsync.mockResolvedValueOnce([{ id: 'x', name: 'X', price: 1, priority: 1, created_at: 0 }]);
    expect(await listWishlist()).toHaveLength(1);
  });
  it('plan: protege colchon de 3 meses y usa lo que sobra al mes', async () => {
    db.getAllAsync.mockResolvedValueOnce([
      { id: 'tv', name: 'TV', price: 4_000_000, priority: 1, created_at: 1 },
      { id: 'cel', name: 'Celular', price: 1_000_000, priority: 2, created_at: 2 },
    ]);
    const v = await getWishPlan();
    expect(v).toMatchObject({ reserve: 6_000_000, available: 2_000_000, monthly: 2_000_000 });
    expect(v.rows.map((r) => [r.id, r.months])).toEqual([['tv', 1], ['cel', 2]]);
  });
});