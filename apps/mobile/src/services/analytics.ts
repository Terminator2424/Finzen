import {
  dailyAllowance, daysInMonthOf, evaluateRule, monthKey, summarizeYear, todayString, weekdayPattern,
  type DailyAllowance, type RuleResult, type WeekdayPattern, type YearSummary,
} from '@finzen/core';
import { getDb } from './db';
import { listBudgetLines, monthTotals, spendingByCategory } from './transactions';

const DAY_MS = 86_400_000;
const EXCLUDED = "('cat_deudas','cat_transferencia','cat_transferencia_in','cat_cobro')";

/** Regla 50/30/20 del mes (necesidades / gustos / ahorro) con los ingresos del mes. */
export async function getRuleReport(month: string = monthKey()): Promise<RuleResult & { month: string }> {
  const totals = await monthTotals(month);
  const cats = await spendingByCategory(month);
  return { month, ...evaluateRule(totals.income, cats.map((c) => ({ name: c.name, total: c.total }))) };
}

/** Gasto por día de la semana en los últimos `days` días. */
export async function getWeekdayPattern(days = 90, now: number = Date.now()): Promise<WeekdayPattern> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ amount: number; occurred_at: number }>(
    `SELECT amount, occurred_at FROM transactions
     WHERE deleted_at IS NULL AND type='expense' AND status='posted' AND occurred_at>=?
       AND COALESCE(category_id,'') NOT IN ${EXCLUDED}`,
    [now - days * DAY_MS],
  );
  return weekdayPattern(rows.map((r) => ({ amount: r.amount, occurredAt: r.occurred_at })));
}

export interface DailyView { allowance: DailyAllowance; budgetTotal: number; spentMonth: number; spentToday: number }

/** Cuánto puedes gastar hoy según tus presupuestos; null si no tienes presupuestos. */
export async function getDailyNow(today: string = todayString()): Promise<DailyView | null> {
  const month = today.slice(0, 7);
  const lines = await listBudgetLines(month);
  if (lines.length === 0) return null;
  const budgetTotal = lines.reduce((s, l) => s + l.amount, 0);
  const spentMonth = lines.reduce((s, l) => s + l.spent, 0);
  const [y, m, d] = today.split('-').map(Number) as [number, number, number];
  const dayStart = Date.UTC(y, m - 1, d, 5, 0, 0); // medianoche en Colombia (UTC-5)
  const db = await getDb();
  const row = await db.getFirstAsync<{ s: number | null }>(
    `SELECT SUM(amount) s FROM transactions
     WHERE deleted_at IS NULL AND type='expense' AND status='posted' AND occurred_at>=? AND occurred_at<?
       AND COALESCE(category_id,'') NOT IN ${EXCLUDED}`,
    [dayStart, dayStart + DAY_MS],
  );
  const spentToday = row?.s ?? 0;
  return { allowance: dailyAllowance(budgetTotal, spentMonth, spentToday, d, daysInMonthOf(month)), budgetTotal, spentMonth, spentToday };
}

export interface MerchantRow { merchant: string; total: number; count: number; share: number }

/** Los comercios donde más has gastado en los últimos `days` días. */
export async function getTopMerchants(days = 90, now: number = Date.now(), limit = 15): Promise<MerchantRow[]> {
  const db = await getDb();
  const since = now - days * DAY_MS;
  const rows = await db.getAllAsync<{ merchant: string; total: number; n: number }>(
    `SELECT MIN(merchant) AS merchant, SUM(amount) AS total, COUNT(*) AS n FROM transactions
     WHERE deleted_at IS NULL AND type='expense' AND status='posted' AND merchant IS NOT NULL AND TRIM(merchant)<>'' AND occurred_at>=?
       AND COALESCE(category_id,'') NOT IN ${EXCLUDED}
     GROUP BY LOWER(TRIM(merchant)) ORDER BY total DESC LIMIT ?`,
    [since, limit],
  );
  const all = await db.getFirstAsync<{ s: number | null }>(
    `SELECT SUM(amount) s FROM transactions
     WHERE deleted_at IS NULL AND type='expense' AND status='posted' AND occurred_at>=? AND COALESCE(category_id,'') NOT IN ${EXCLUDED}`,
    [since],
  );
  const sum = all?.s ?? 0;
  return rows.map((r) => ({ merchant: r.merchant, total: r.total, count: r.n, share: sum > 0 ? r.total / sum : 0 }));
}

/** Resumen de un año calendario (por defecto el actual). */
export async function getYear(year: number = Number(todayString().slice(0, 4))): Promise<YearSummary & { year: number }> {
  const list = [];
  for (let m = 1; m <= 12; m++) {
    const key = `${year}-${String(m).padStart(2, '0')}`;
    const t = await monthTotals(key);
    list.push({ month: key, income: t.income, expense: t.expense });
  }
  return { year, ...summarizeYear(list) };
}