/** Dividir una cuenta entre varias personas con propina opcional. Funciones puras. */
export interface SplitResult { tip: number; total: number; perPerson: number; /** Lo que sobra por redondear hacia arriba. */ extra: number }

export function splitBill(amount: number, people: number, tipPct = 0, roundTo = 100): SplitResult {
  const n = Math.max(1, Math.round(people));
  const tip = Math.round(amount * Math.max(0, tipPct) / 100);
  const total = Math.round(amount) + tip;
  const step = Math.max(1, roundTo);
  const perPerson = Math.ceil(total / n / step) * step;
  return { tip, total, perPerson, extra: perPerson * n - total };
}