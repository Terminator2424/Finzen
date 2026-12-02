/** Gastos hormiga: compras pequeñas y repetidas que sumadas pesan. Funciones puras. */
export interface AntTx { merchant: string | null; amount: number; occurredAt: number }
export interface AntGroup { merchant: string; count: number; total: number; average: number }
export interface AntReport { groups: AntGroup[]; total: number; count: number; monthly: number; yearly: number }

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();

/**
 * Agrupa por comercio las compras de hasta `maxAmount` y se queda con los comercios repetidos `minCount`+ veces.
 * `spanDays` = días que cubre el historial, para proyectar al mes y al año.
 */
export function findAntExpenses(txs: AntTx[], spanDays: number, opts: { maxAmount?: number; minCount?: number } = {}): AntReport {
  const maxAmount = opts.maxAmount ?? 20_000;
  const minCount = opts.minCount ?? 4;
  const map = new Map<string, { label: string; count: number; total: number }>();
  for (const t of txs) {
    if (!t.merchant || t.amount <= 0 || t.amount > maxAmount) continue;
    const key = norm(t.merchant);
    if (!key) continue;
    const g = map.get(key) ?? { label: t.merchant.trim(), count: 0, total: 0 };
    g.count++;
    g.total += t.amount;
    map.set(key, g);
  }
  const groups = [...map.values()]
    .filter((g) => g.count >= minCount)
    .map((g) => ({ merchant: g.label, count: g.count, total: g.total, average: Math.round(g.total / g.count) }))
    .sort((a, b) => b.total - a.total);
  const total = groups.reduce((s, g) => s + g.total, 0);
  const count = groups.reduce((s, g) => s + g.count, 0);
  const perDay = spanDays > 0 ? total / spanDays : 0;
  return { groups, total, count, monthly: Math.round(perDay * 30), yearly: Math.round(perDay * 365) };
}