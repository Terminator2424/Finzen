import { describe, expect, it } from 'vitest';
import { orderWishlist, planWishlist, type WishItem } from './wishlist';

const w = (id: string, price: number, priority: number, createdAt = 0): WishItem => ({ id, name: id, price, priority, createdAt });

describe('orderWishlist', () => {
  it('por prioridad, luego precio, luego antiguedad', () => {
    const o = orderWishlist([w('c', 500, 2), w('a', 900, 1), w('b', 100, 2), w('d', 100, 2, -5)]);
    expect(o.map((x) => x.id)).toEqual(['a', 'd', 'b', 'c']);
  });
});

describe('planWishlist', () => {
  it('acumula y calcula meses', () => {
    const p = planWishlist([w('tv', 2_000_000, 1), w('tenis', 400_000, 2)], 500_000, 300_000);
    expect(p.map((r) => [r.id, r.months])).toEqual([['tv', 5], ['tenis', 7]]);
  });
  it('lo que ya alcanza va en 0 meses', () => {
    expect(planWishlist([w('x', 100, 1)], 1_000, 0)[0]?.months).toBe(0);
  });
  it('sin ahorro mensual y sin saldo no hay fecha', () => {
    expect(planWishlist([w('x', 100, 1)], 0, 0)[0]?.months).toBeNull();
  });
  it('lista vacia', () => expect(planWishlist([], 10, 10)).toEqual([]));
});