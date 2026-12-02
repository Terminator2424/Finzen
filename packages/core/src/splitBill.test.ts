import { describe, expect, it } from 'vitest';
import { splitBill } from './splitBill';

describe('splitBill', () => {
  it('divide sin propina', () => {
    expect(splitBill(90_000, 3, 0)).toEqual({ tip: 0, total: 90_000, perPerson: 30_000, extra: 0 });
  });
  it('con propina del 10 % y redondeo hacia arriba', () => {
    const r = splitBill(100_000, 3, 10);
    expect(r).toMatchObject({ tip: 10_000, total: 110_000, perPerson: 36_700 });
    expect(r.extra).toBe(36_700 * 3 - 110_000);
  });
  it('una persona o personas invalidas', () => {
    expect(splitBill(5_000, 0, 0).perPerson).toBe(5_000);
    expect(splitBill(5_050, 1, 0, 1).perPerson).toBe(5_050);
  });
});