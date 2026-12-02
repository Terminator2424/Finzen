/**
 * Detecta gastos que se repiten cada mes (suscripciones, arriendo, cuotas informales) a partir del historial.
 * Funciones puras. Un candidato necesita 3+ meses distintos, montos parecidos y día de cobro estable.
 */
export interface HistoryTx { merchant: string | null; amount: number; occurredAt: number }
export interface RecurringCandidate { merchant: string; amount: number; day: number; months: number }

/** Colombia = UTC-5. */
const DEFAULT_OFFSET_MIN = -300;

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? (s[m] as number) : Math.round(((s[m - 1] as number) + (s[m] as number)) / 2);
};

export function detectRecurring(
  txs: HistoryTx[],
  opts: { minMonths?: number; amountTolerance?: number; dayTolerance?: number; offsetMin?: number } = {},
): RecurringCandidate[] {
  const minMonths = opts.minMonths ?? 3;
  const tol = opts.amountTolerance ?? 0.1;
  const dayTol = opts.dayTolerance ?? 3;
  const offset = opts.offsetMin ?? DEFAULT_OFFSET_MIN;

  const groups = new Map<string, { label: string; items: { month: string; day: number; amount: number }[] }>();
  for (const t of txs) {
    if (!t.merchant || t.amount <= 0) continue;
    const key = norm(t.merchant);
    if (key.length < 2) continue;
    const d = new Date(t.occurredAt + offset * 60_000);
    const month = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    const g = groups.get(key) ?? { label: t.merchant.trim(), items: [] };
    g.items.push({ month, day: d.getUTCDate(), amount: t.amount });
    groups.set(key, g);
  }

  const out: RecurringCandidate[] = [];
  for (const g of groups.values()) {
    // Una sola ocurrencia por mes (la más cercana a la mediana del día).
    const byMonth = new Map<string, { day: number; amount: number }>();
    for (const it of g.items) if (!byMonth.has(it.month)) byMonth.set(it.month, it);
    if (byMonth.size < minMonths) continue;
    const entries = [...byMonth.values()];
    const amount = median(entries.map((e) => e.amount));
    const day = median(entries.map((e) => e.day));
    const stableAmount = entries.every((e) => Math.abs(e.amount - amount) <= amount * tol);
    const stableDay = entries.every((e) => Math.abs(e.day - day) <= dayTol);
    if (stableAmount && stableDay) out.push({ merchant: g.label, amount, day, months: entries.length });
  }
  return out.sort((a, b) => b.months - a.months || b.amount - a.amount);
}

/** ¿Ya existe un gasto fijo con ese nombre (sin importar mayúsculas ni tildes)? */
export const sameName = (a: string, b: string) => norm(a) === norm(b);