import { addMonthKey, healthReport, monthKey, type HealthReport } from '@finzen/core';
import { getDb } from './db';
import { monthTotals } from './transactions';

export interface HealthView extends HealthReport {
  avgIncome: number;
  avgExpense: number;
  liquid: number;
  monthlyDebtPayments: number;
  monthsUsed: number;
}

/** Promedia hasta los últimos 3 meses con movimiento y mide ahorro, fondo de emergencia y peso de las deudas. */
export async function getHealth(month: string = monthKey()): Promise<HealthView> {
  const db = await getDb();
  const totals = [];
  for (let k = 0; k < 3; k++) {
    const t = await monthTotals(addMonthKey(month, -k));
    if (t.income > 0 || t.expense > 0) totals.push(t);
  }
  const n = totals.length;
  const avgIncome = n ? Math.round(totals.reduce((s, t) => s + t.income, 0) / n) : 0;
  const avgExpense = n ? Math.round(totals.reduce((s, t) => s + t.expense, 0) / n) : 0;

  const liq = await db.getFirstAsync<{ s: number | null }>('SELECT SUM(balance) s FROM accounts WHERE deleted_at IS NULL AND archived=0');
  const pay = await db.getFirstAsync<{ s: number | null }>(
    "SELECT SUM(monthly_payment) s FROM debts WHERE deleted_at IS NULL AND status='active' AND balance>0 AND monthly_payment IS NOT NULL",
  );
  const liquid = Math.max(0, liq?.s ?? 0);
  const monthlyDebtPayments = pay?.s ?? 0;
  return { ...healthReport({ avgIncome, avgExpense, liquid, monthlyDebtPayments }), avgIncome, avgExpense, liquid, monthlyDebtPayments, monthsUsed: n };
}