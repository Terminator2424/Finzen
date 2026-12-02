import { describe, expect, it } from 'vitest';
import { findAntExpenses } from './antExpenses';

const mk = (merchant: string | null, amount: number, n: number) => Array.from({ length: n }, () => ({ merchant, amount, occurredAt: 0 }));

describe('findAntExpenses', () => {
  it('sin datos', () => {
    expect(findAntExpenses([], 90)).toEqual({ groups: [], total: 0, count: 0, monthly: 0, yearly: 0 });
  });
  it('agrupa comercios repetidos de poco valor', () => {
    const r = findAntExpenses([
      ...mk('Tinto Juan', 3_000, 10), ...mk('tinto  juan', 3_000, 5),
      ...mk('Panaderia', 8_000, 4), ...mk('Cine', 25_000, 6), ...mk('Kiosco', 2_000, 2), ...mk(null, 1_000, 9),
    ], 90);
    expect(r.groups.map((g) => g.merchant)).toEqual(['Tinto Juan', 'Panaderia']);
    expect(r.groups[0]).toMatchObject({ count: 15, total: 45_000, average: 3_000 });
    expect(r.total).toBe(77_000);
    expect(r.count).toBe(19);
    expect(r.monthly).toBe(25_667);
    expect(r.yearly).toBe(312_278);
  });
  it('opciones personalizadas y span invalido', () => {
    const r = findAntExpenses(mk('Cine', 25_000, 2), 0, { maxAmount: 30_000, minCount: 2 });
    expect(r.groups).toHaveLength(1);
    expect(r.monthly).toBe(0);
  });
});