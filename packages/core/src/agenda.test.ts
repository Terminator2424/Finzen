import { describe, expect, it } from 'vitest';
import { groupEventsByWeek } from './agenda';

describe('groupEventsByWeek', () => {
  const ev = [
    { date: '2026-12-10', amount: -50, label: 'B' },
    { date: '2026-12-02', amount: -100, label: 'A' },
    { date: '2026-12-08', amount: -20, label: 'C' },
    { date: '2026-11-30', amount: -1, label: 'pasado' },
    { date: '2027-06-01', amount: -1, label: 'lejano' },
  ];
  it('agrupa por semanas desde hoy y descarta lo fuera de rango', () => {
    const w = groupEventsByWeek(ev, '2026-12-01');
    expect(w.map((x) => x.index)).toEqual([0, 1]);
    expect(w[0]).toMatchObject({ from: '2026-12-01', to: '2026-12-07', total: -100 });
    expect(w[1]?.events.map((e) => e.label)).toEqual(['C', 'B']);
    expect(w[1]?.total).toBe(-70);
  });
  it('sin eventos devuelve vacio', () => {
    expect(groupEventsByWeek([], '2026-12-01')).toEqual([]);
  });
});