import { detectRecurring, sameName, type RecurringCandidate } from '@finzen/core';
import { getDb } from './db';

const DAYS = 200;

/** Gastos que parecen fijos (se repiten cada mes) y que todavía no están en "Gastos fijos". */
export async function suggestRecurring(now: number = Date.now()): Promise<RecurringCandidate[]> {
  const db = await getDb();
  const since = now - DAYS * 86_400_000;
  const txs = await db.getAllAsync<{ merchant: string | null; amount: number; occurred_at: number }>(
    `SELECT merchant, amount, occurred_at FROM transactions
     WHERE deleted_at IS NULL AND type='expense' AND status='posted' AND merchant IS NOT NULL AND occurred_at>=?
       AND (category_id IS NULL OR category_id NOT IN ('cat_deudas','cat_transferencia','cat_cobro'))`,
    [since],
  );
  const existing = await db.getAllAsync<{ name: string }>('SELECT name FROM recurring_expenses WHERE deleted_at IS NULL');
  return detectRecurring(txs.map((t) => ({ merchant: t.merchant, amount: t.amount, occurredAt: t.occurred_at })))
    .filter((c) => !existing.some((e) => sameName(e.name, c.merchant)));
}