import { toggleWeek, type ChallengeState } from '@finzen/core';
import { getSetting, setSetting } from './repo';

const KEY = 'challenge52';
const DEFAULT: ChallengeState = { base: 1000, done: [] };

/** Estado del reto de 52 semanas (guardado en ajustes; se pierde solo si borras los ajustes). */
export async function getChallenge(): Promise<ChallengeState> {
  const raw = await getSetting(KEY);
  if (!raw) return { ...DEFAULT };
  try {
    const p = JSON.parse(raw) as Partial<ChallengeState>;
    const base = typeof p.base === 'number' && p.base > 0 ? Math.round(p.base) : DEFAULT.base;
    const done = Array.isArray(p.done) ? p.done.filter((w): w is number => Number.isInteger(w) && w >= 1 && w <= 52) : [];
    return { base, done: [...new Set(done)].sort((a, b) => a - b) };
  } catch {
    return { ...DEFAULT };
  }
}

export async function saveChallenge(s: ChallengeState): Promise<void> {
  await setSetting(KEY, JSON.stringify(s));
}

export async function toggleChallengeWeek(week: number): Promise<ChallengeState> {
  const next = toggleWeek(await getChallenge(), week);
  await saveChallenge(next);
  return next;
}

export async function setChallengeBase(base: number): Promise<ChallengeState> {
  const next = { ...(await getChallenge()), base: Math.max(1, Math.round(base)) };
  await saveChallenge(next);
  return next;
}