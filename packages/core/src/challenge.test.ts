import { describe, expect, it } from 'vitest';
import { challengeAmount, challengeTotals, toggleWeek } from './challenge';

describe('challenge52', () => {
  it('monto por semana', () => {
    expect(challengeAmount(1, 1000)).toBe(1000);
    expect(challengeAmount(52, 1000)).toBe(52_000);
    expect(challengeAmount(0, 1000)).toBe(0);
    expect(challengeAmount(53, 1000)).toBe(0);
  });
  it('total del reto = base * 1378', () => {
    expect(challengeTotals({ base: 1000, done: [] })).toMatchObject({ total: 1_378_000, saved: 0, nextWeek: 1, progress: 0 });
  });
  it('avance y siguiente semana', () => {
    const t = challengeTotals({ base: 1000, done: [1, 2, 4] });
    expect(t).toMatchObject({ saved: 7000, nextWeek: 3 });
    expect(t.remaining).toBe(1_371_000);
  });
  it('completo no tiene siguiente semana', () => {
    const all = Array.from({ length: 52 }, (_, i) => i + 1);
    expect(challengeTotals({ base: 10, done: all })).toMatchObject({ nextWeek: null, remaining: 0, progress: 1 });
  });
  it('marca y desmarca ordenando', () => {
    let s = { base: 1000, done: [3] };
    s = toggleWeek(s, 1);
    expect(s.done).toEqual([1, 3]);
    s = toggleWeek(s, 3);
    expect(s.done).toEqual([1]);
    expect(toggleWeek(s, 99)).toBe(s);
  });
});