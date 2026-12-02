/** Agrupa pagos programados por semana a partir de hoy. Funciones puras. */
export interface AgendaEvent { date: string; amount: number; label: string }
export interface AgendaWeek { index: number; from: string; to: string; events: AgendaEvent[]; total: number }

const toUtc = (d: string) => { const [y, m, dd] = d.split('-').map(Number) as [number, number, number]; return Date.UTC(y, m - 1, dd); };
const fmt = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export function groupEventsByWeek(events: AgendaEvent[], today: string, weeks = 9): AgendaWeek[] {
  const base = toUtc(today);
  const out: AgendaWeek[] = Array.from({ length: weeks }, (_, i) => ({
    index: i, from: fmt(base + i * 7 * 86_400_000), to: fmt(base + (i * 7 + 6) * 86_400_000), events: [], total: 0,
  }));
  for (const e of [...events].sort((a, b) => a.date.localeCompare(b.date))) {
    const diff = Math.floor((toUtc(e.date) - base) / 86_400_000);
    if (diff < 0) continue;
    const w = out[Math.floor(diff / 7)];
    if (!w) continue;
    w.events.push(e);
    w.total += e.amount;
  }
  return out.filter((w) => w.events.length > 0);
}