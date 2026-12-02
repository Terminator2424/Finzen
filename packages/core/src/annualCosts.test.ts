import { describe, expect, it } from 'vitest';
import { annualCosts } from './annualCosts';

describe('annualCosts', () => {
  it('suma, anualiza y calcula el peso', () => {
    const r = annualCosts([{ name: 'Netflix', amount: 40_000 }, { name: 'Arriendo', amount: 1_000_000 }, { name: 'Roto', amount: 0 }], 4_000_000);
    expect(r.items.map((i) => i.name)).toEqual(['Arriendo', 'Netflix']);
    expect(r).toMatchObject({ monthly: 1_040_000, annual: 12_480_000 });
    expect(r.share).toBeCloseTo(0.26);
    expect(r.items[1]).toMatchObject({ annual: 480_000 });
  });
  it('sin ingresos no hay porcentaje', () => {
    const r = annualCosts([{ name: 'X', amount: 10 }], 0);
    expect(r.share).toBeNull();
    expect(r.items[0]?.share).toBeNull();
  });
});