import { describe, expect, it } from 'vitest';
import { detectRecurring, sameName } from './detectRecurring';

// Mediodía en Colombia (UTC-5) = 17:00 UTC
const at = (y: number, m: number, d: number) => Date.UTC(y, m - 1, d, 17, 0, 0);

describe('detectRecurring', () => {
  it('encuentra una suscripcion mensual estable', () => {
    const txs = [
      { merchant: 'Netflix', amount: 38_900, occurredAt: at(2026, 8, 15) },
      { merchant: 'NETFLIX ', amount: 38_900, occurredAt: at(2026, 9, 16) },
      { merchant: 'netflix', amount: 39_500, occurredAt: at(2026, 10, 15) },
      { merchant: 'Netflix', amount: 38_900, occurredAt: at(2026, 11, 14) },
    ];
    const r = detectRecurring(txs);
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ amount: 38_900, day: 15, months: 4 });
  });
  it('ignora lo que no llega a 3 meses, cambia mucho de monto o de dia', () => {
    const base = { merchant: 'Tienda', amount: 10_000 };
    expect(detectRecurring([{ ...base, occurredAt: at(2026, 9, 5) }, { ...base, occurredAt: at(2026, 10, 5) }])).toEqual([]);
    expect(detectRecurring([
      { merchant: 'Rappi', amount: 10_000, occurredAt: at(2026, 9, 5) },
      { merchant: 'Rappi', amount: 55_000, occurredAt: at(2026, 10, 5) },
      { merchant: 'Rappi', amount: 23_000, occurredAt: at(2026, 11, 5) },
    ])).toEqual([]);
    expect(detectRecurring([
      { merchant: 'Cafe', amount: 5_000, occurredAt: at(2026, 9, 2) },
      { merchant: 'Cafe', amount: 5_000, occurredAt: at(2026, 10, 14) },
      { merchant: 'Cafe', amount: 5_000, occurredAt: at(2026, 11, 27) },
    ])).toEqual([]);
  });
  it('varias compras el mismo mes cuentan una sola vez', () => {
    const r = detectRecurring([
      { merchant: 'Gym', amount: 80_000, occurredAt: at(2026, 9, 1) },
      { merchant: 'Gym', amount: 80_000, occurredAt: at(2026, 9, 2) },
      { merchant: 'Gym', amount: 80_000, occurredAt: at(2026, 10, 1) },
    ]);
    expect(r).toEqual([]);
  });
  it('descarta sin comercio o monto invalido y ordena por meses', () => {
    const mk = (m: string, amount: number, months: number[]) => months.map((mo) => ({ merchant: m, amount, occurredAt: at(2026, mo, 10) }));
    const r = detectRecurring([
      ...mk('Alfa', 1000, [6, 7, 8]), ...mk('Beta', 2000, [5, 6, 7, 8]),
      { merchant: null, amount: 5, occurredAt: at(2026, 1, 1) }, { merchant: 'Z', amount: 0, occurredAt: at(2026, 1, 1) }, { merchant: '!', amount: 5, occurredAt: at(2026, 1, 1) },
    ]);
    expect(r.map((c) => c.merchant)).toEqual(['Beta', 'Alfa']);
  });
  it('compara nombres sin tildes ni mayusculas', () => {
    expect(sameName('Café Juan', 'cafe  juan')).toBe(true);
    expect(sameName('A', 'B')).toBe(false);
  });
});