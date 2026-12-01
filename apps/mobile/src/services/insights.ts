import { addMonthKey } from '@finzen/core';
import { getDb } from './db';
import { monthTotals, spendingByCategory, type MonthTotals, type TxRow } from './transactions';

const SKIP_CATS = "('cat_deudas','cat_transferencia','cat_transferencia_in','cat_cobro')";
const DAY = 86_400_000;

// ───────────── Buscar y filtrar ─────────────
export interface SearchOpts {
  text?: string; type?: 'expense' | 'income'; categoryId?: string; accountId?: string; from?: number; to?: number; limit?: number;
}

export async function searchTransactions(o: SearchOpts = {}): Promise<TxRow[]> {
  const db = await getDb();
  const where = ['t.deleted_at IS NULL', "t.status <> 'needs_installments'"];
  const args: (string | number)[] = [];
  const text = o.text?.trim().toLowerCase().slice(0, 60);
  if (text) {
    const like = '%' + text.replace(/[\\%_]/g, (c) => '\\' + c) + '%';
    where.push("(lower(COALESCE(t.merchant,'')) LIKE ? ESCAPE '\\' OR lower(COALESCE(t.note,'')) LIKE ? ESCAPE '\\' OR lower(COALESCE(c.name,'')) LIKE ? ESCAPE '\\')");
    args.push(like, like, like);
  }
  if (o.type) { where.push('t.type=?'); args.push(o.type); }
  if (o.categoryId) { where.push('t.category_id=?'); args.push(o.categoryId); }
  if (o.accountId) { where.push('t.account_id=?'); args.push(o.accountId); }
  if (o.from !== undefined) { where.push('t.occurred_at >= ?'); args.push(o.from); }
  if (o.to !== undefined) { where.push('t.occurred_at < ?'); args.push(o.to); }
  args.push(Math.min(o.limit ?? 200, 500));
  return db.getAllAsync<TxRow>(
    `SELECT t.id,t.type,t.amount,t.merchant,t.note,t.occurred_at,t.payment_method,t.status,
            t.category_id,c.name AS category_name,t.account_id,t.debt_id
       FROM transactions t LEFT JOIN categories c ON c.id = t.category_id
      WHERE ${where.join(' AND ')} ORDER BY t.occurred_at DESC LIMIT ?`,
    args,
  );
}

// ───────────── Comparativo mensual ─────────────
export interface CategoryDelta { categoryId: string; name: string; current: number; previous: number; delta: number }
export interface MonthComparison {
  month: string; previousMonth: string; current: MonthTotals; previous: MonthTotals; categories: CategoryDelta[];
}

/** Variacion porcentual; null si no hay base de comparacion. */
export const pctChange = (current: number, previous: number): number | null =>
  previous > 0 ? Math.round(((current - previous) / previous) * 100) : null;

export async function compareMonths(month: string): Promise<MonthComparison> {
  const previousMonth = addMonthKey(month, -1);
  const [current, previous, curCats, prevCats] = await Promise.all([
    monthTotals(month), monthTotals(previousMonth), spendingByCategory(month), spendingByCategory(previousMonth),
  ]);
  const byId = new Map<string, CategoryDelta>();
  for (const c of curCats) byId.set(c.categoryId, { categoryId: c.categoryId, name: c.name, current: c.total, previous: 0, delta: 0 });
  for (const p of prevCats) {
    const e = byId.get(p.categoryId) ?? { categoryId: p.categoryId, name: p.name, current: 0, previous: 0, delta: 0 };
    e.previous = p.total;
    byId.set(p.categoryId, e);
  }
  const categories = [...byId.values()]
    .map((e) => ({ ...e, delta: e.current - e.previous }))
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
  return { month, previousMonth, current, previous, categories };
}

// ───────────── Gastos inusuales ─────────────
export interface UnusualExpense { id: string; merchant: string | null; amount: number; occurred_at: number; average: number }
const UNUSUAL_MIN = 50_000;
const UNUSUAL_FACTOR = 3;
const MIN_HISTORY = 10;

/** Gastos de los ultimos 7 dias que superan 3 veces tu gasto promedio de los 90 dias anteriores. */
export async function unusualExpenses(now = Date.now()): Promise<UnusualExpense[]> {
  const db = await getDb();
  const base = `deleted_at IS NULL AND status='posted' AND type='expense' AND debt_id IS NULL AND COALESCE(category_id,'') NOT IN ${SKIP_CATS}`;
  const hist = await db.getFirstAsync<{ n: number; avg: number | null }>(
    `SELECT COUNT(*) AS n, AVG(amount) AS avg FROM transactions WHERE ${base} AND occurred_at >= ? AND occurred_at < ?`,
    [now - 97 * DAY, now - 7 * DAY],
  );
  if (!hist || hist.n < MIN_HISTORY || !hist.avg) return [];
  const limit = Math.max(UNUSUAL_MIN, hist.avg * UNUSUAL_FACTOR);
  const rows = await db.getAllAsync<{ id: string; merchant: string | null; amount: number; occurred_at: number }>(
    `SELECT id, merchant, amount, occurred_at FROM transactions WHERE ${base} AND occurred_at >= ? AND amount >= ? ORDER BY amount DESC LIMIT 10`,
    [now - 7 * DAY, limit],
  );
  return rows.map((r) => ({ ...r, average: Math.round(hist.avg!) }));
}