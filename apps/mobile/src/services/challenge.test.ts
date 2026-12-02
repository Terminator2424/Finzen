import { beforeEach, describe, expect, it, vi } from 'vitest';

let store: string | null = null;
vi.mock('./repo', () => ({
  getSetting: vi.fn(async () => store),
  setSetting: vi.fn(async (_k: string, v: string) => { store = v; }),
}));

import { getChallenge, saveChallenge, setChallengeBase, toggleChallengeWeek } from './challenge';

beforeEach(() => { store = null; });

describe('reto de 52 semanas (servicio)', () => {
  it('estado inicial por defecto', async () => {
    expect(await getChallenge()).toEqual({ base: 1000, done: [] });
  });
  it('marca semanas y persiste', async () => {
    await toggleChallengeWeek(3);
    const s = await toggleChallengeWeek(1);
    expect(s.done).toEqual([1, 3]);
    expect((await getChallenge()).done).toEqual([1, 3]);
    expect((await toggleChallengeWeek(3)).done).toEqual([1]);
  });
  it('cambia la base sin perder avance y exige minimo 1', async () => {
    await saveChallenge({ base: 1000, done: [2] });
    expect(await setChallengeBase(5000.4)).toEqual({ base: 5000, done: [2] });
    expect((await setChallengeBase(0)).base).toBe(1);
  });
  it('datos corruptos vuelven al estado por defecto', async () => {
    store = 'no es json';
    expect(await getChallenge()).toEqual({ base: 1000, done: [] });
    store = JSON.stringify({ base: -5, done: [1, 1, 99, 'x', 2] });
    expect(await getChallenge()).toEqual({ base: 1000, done: [1, 2] });
  });
});