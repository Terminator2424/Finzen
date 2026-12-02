import { describe, expect, it } from 'vitest';
import { summarizeYear } from './yearSummary';

describe('summarizeYear', () => {
  it('sin datos', () => {
    expect(summarizeYear([{ month: '2026-01', income: 0, expense: 0 }])).toMatchObject({ months: [], saved: 0, best: null, worst: null });
  });
  it('totales, promedio y mejor/peor mes', () => {
    const y = summarizeYear([
      { month: '2026-01', income: 1000, expense: 600 },
      { month: '2026-02', income: 1000, expense: 1200 },
      { month: '2026-03', income: 0, expense: 0 },
      { month: '2026-04', income: 1000, expense: 400 },
    ]);
    expect(y.months).toHaveLength(3);
    expect(y).toMatchObject({ income: 3000, expense: 2200, saved: 800, avgExpense: 733, maxExpense: 1200 });
    expect(y.best?.month).toBe('2026-04');
    expect(y.worst?.month).toBe('2026-02');
  });
});