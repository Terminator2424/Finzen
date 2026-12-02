/** Patrón de gasto por día de la semana. Funciones puras. */
export const WEEKDAY_NAMES = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'] as const;
export interface WeekdayStat { day: number; name: string; total: number; count: number; share: number }
export interface WeekdayPattern { days: WeekdayStat[]; priciest: WeekdayStat | null; cheapest: WeekdayStat | null; total: number }

export function weekdayPattern(txs: { amount: number; occurredAt: number }[], offsetMin = -300): WeekdayPattern {
  const days: WeekdayStat[] = WEEKDAY_NAMES.map((name, day) => ({ day, name, total: 0, count: 0, share: 0 }));
  let total = 0;
  for (const t of txs) {
    if (t.amount <= 0) continue;
    const d = new Date(t.occurredAt + offsetMin * 60_000).getUTCDay();
    const s = days[d] as WeekdayStat;
    s.total += t.amount;
    s.count++;
    total += t.amount;
  }
  for (const s of days) s.share = total > 0 ? s.total / total : 0;
  if (total === 0) return { days, priciest: null, cheapest: null, total };
  const withData = days.filter((d) => d.count > 0);
  const priciest = withData.reduce((a, b) => (b.total > a.total ? b : a), withData[0] as WeekdayStat);
  const cheapest = days.reduce((a, b) => (b.total < a.total ? b : a), days[0] as WeekdayStat);
  return { days, priciest, cheapest, total };
}