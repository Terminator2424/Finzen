import { describe, expect, it } from 'vitest';
import { weekdayPattern } from './weekday';

// 2026-12-05 es sábado; al mediodía en Colombia
const at = (d: number) => Date.UTC(2026, 11, d, 17);

describe('weekdayPattern', () => {
  it('sin gastos', () => {
    const p = weekdayPattern([]);
    expect(p).toMatchObject({ priciest: null, cheapest: null, total: 0 });
    expect(p.days).toHaveLength(7);
  });
  it('agrupa por dia y detecta el mas caro', () => {
    const p = weekdayPattern([
      { amount: 100, occurredAt: at(5) }, { amount: 300, occurredAt: at(5) },
      { amount: 50, occurredAt: at(7) }, { amount: 0, occurredAt: at(8) },
    ]);
    expect(p.total).toBe(450);
    expect(p.priciest).toMatchObject({ name: 'Sábado', total: 400, count: 2 });
    expect(p.days[1]).toMatchObject({ name: 'Lunes', total: 50 });
    expect(p.priciest?.share).toBeCloseTo(400 / 450);
    expect(p.cheapest?.total).toBe(0);
  });
  it('respeta la zona horaria (23:30 en Colombia sigue siendo el mismo dia)', () => {
    const late = Date.UTC(2026, 11, 6, 4, 30); // 5 dic 23:30 en UTC-5
    expect(weekdayPattern([{ amount: 10, occurredAt: late }]).priciest?.name).toBe('Sábado');
  });
});