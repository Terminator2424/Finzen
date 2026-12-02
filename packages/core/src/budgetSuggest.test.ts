import { describe, expect, it } from 'vitest';
import { suggestAmount, suggestBudgets } from './budgetSuggest';

describe('suggestAmount', () => {
  it('promedia, agrega margen y redondea hacia arriba', () => {
    expect(suggestAmount([300_000, 340_000, 320_000])).toEqual({ average: 320_000, suggested: 360_000 });
  });
  it('ignora meses sin gasto y exige al menos 2 meses', () => {
    expect(suggestAmount([0, 500_000, 0])).toBeNull();
    expect(suggestAmount([0, 100_000, 100_000])).toEqual({ average: 100_000, suggested: 110_000 });
  });
  it('respeta margen y paso personalizados', () => {
    expect(suggestAmount([1000, 1000], { margin: 0, step: 500 })).toEqual({ average: 1000, suggested: 1000 });
  });
});

describe('suggestBudgets', () => {
  const hist = [
    { categoryId: 'a', name: 'Comida', months: [600_000, 640_000, 620_000] },
    { categoryId: 'b', name: 'Ocio', months: [100_000, 0, 0] },
    { categoryId: 'c', name: 'Taxi', months: [50_000, 55_000, 45_000] },
    { categoryId: 'd', name: 'Gym', months: [80_000, 80_000, 80_000] },
  ];
  it('ordena, salta sin historial y omite presupuestos parecidos', () => {
    const r = suggestBudgets(hist, new Map([['c', 100_000], ['d', 90_000]]));
    expect(r.map((x) => x.categoryId)).toEqual(['a', 'c']);
    expect(r[0]).toMatchObject({ average: 620_000, suggested: 690_000, current: null });
    expect(r[1]).toMatchObject({ suggested: 60_000, current: 100_000 });
  });
});