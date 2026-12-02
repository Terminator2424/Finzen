import { describe, expect, it } from 'vitest';
import { summarizeMonth } from './monthSummary';

const cats = [{ name: 'Comida', total: 600 }, { name: 'Transporte', total: 300 }, { name: 'Ocio', total: 100 }, { name: 'Vacia', total: 0 }];

describe('summarizeMonth', () => {
  it('mes sin movimientos', () => {
    const s = summarizeMonth({ income: 0, expense: 0 }, null, []);
    expect(s.highlights).toEqual(['Todavía no hay movimientos este mes.']);
    expect(s.topCategories).toEqual([]);
  });
  it('ahorro, cambio contra el mes anterior y categoria principal', () => {
    const s = summarizeMonth({ income: 2000, expense: 1000 }, { income: 2000, expense: 800 }, cats);
    expect(s.saved).toBe(1000);
    expect(s.savingsRate).toBe(0.5);
    expect(s.expenseChange).toBeCloseTo(0.25);
    expect(s.topCategories.map((c) => c.name)).toEqual(['Comida', 'Transporte', 'Ocio']);
    expect(s.topCategories[0]?.share).toBeCloseTo(0.6);
    expect(s.highlights).toEqual([
      'Ahorraste el 50 % de tus ingresos.',
      'Gastaste 25 % más que el mes pasado.',
      'Tu mayor gasto fue Comida (60 % del total).',
    ]);
  });
  it('gasto mayor al ingreso y gastos menores o iguales al mes pasado', () => {
    const a = summarizeMonth({ income: 1000, expense: 1200 }, { income: 1000, expense: 1500 }, cats);
    expect(a.highlights[0]).toBe('Gastaste 20 % más de lo que ingresó.');
    expect(a.highlights[1]).toBe('Gastaste 20 % menos que el mes pasado.');
    const b = summarizeMonth({ income: 1000, expense: 1010 }, { income: 1000, expense: 1000 }, []);
    expect(b.highlights[1]).toBe('Tus gastos están casi igual que el mes pasado.');
    expect(b.highlights).toHaveLength(2);
  });
  it('sin ingresos ni mes anterior', () => {
    const s = summarizeMonth({ income: 0, expense: 500 }, null, cats, 1);
    expect(s.savingsRate).toBeNull();
    expect(s.expenseChange).toBeNull();
    expect(s.highlights[0]).toBe('No registraste ingresos este mes.');
    expect(s.topCategories).toHaveLength(1);
  });
});