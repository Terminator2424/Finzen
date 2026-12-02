/** Reto de ahorro de las 52 semanas: la semana N se aparta N × base. Funciones puras. */
export const CHALLENGE_WEEKS = 52;
export const challengeAmount = (week: number, base: number) => (week >= 1 && week <= CHALLENGE_WEEKS ? week * base : 0);

export interface ChallengeState { base: number; done: number[] }
export interface ChallengeTotals { saved: number; total: number; remaining: number; nextWeek: number | null; progress: number }

export function challengeTotals(s: ChallengeState): ChallengeTotals {
  const done = new Set(s.done.filter((w) => w >= 1 && w <= CHALLENGE_WEEKS));
  const total = (s.base * CHALLENGE_WEEKS * (CHALLENGE_WEEKS + 1)) / 2;
  let saved = 0;
  for (const w of done) saved += challengeAmount(w, s.base);
  let nextWeek: number | null = null;
  for (let w = 1; w <= CHALLENGE_WEEKS; w++) if (!done.has(w)) { nextWeek = w; break; }
  return { saved, total, remaining: total - saved, nextWeek, progress: total > 0 ? saved / total : 0 };
}

/** Marca o desmarca una semana, devolviendo un estado nuevo con la lista ordenada. */
export function toggleWeek(s: ChallengeState, week: number): ChallengeState {
  if (week < 1 || week > CHALLENGE_WEEKS) return s;
  const has = s.done.includes(week);
  return { ...s, done: (has ? s.done.filter((w) => w !== week) : [...s.done, week]).sort((a, b) => a - b) };
}