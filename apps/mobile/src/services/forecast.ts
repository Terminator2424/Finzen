import { budgetPace, daysInMonthOf, projectMonthEnd, savingsRate, todayString, type BudgetPace, type StrategyDebt } from '@finzen/core';
import { getDb } from './db';
import { listBudgetLines, monthTotals } from './transactions';

export interface ForecastLine { name: string; budget: number; spent: number; pace: BudgetPace }
export interface MonthForecast {
  month: string;
  day: number;
  daysInMonth: number;
  income: number;
  expense: number;
  projectedExpense: number;
  /** Tasa de ahorro hasta hoy (null si aun no hay ingresos). */
  savingsRate: number | null;
  lines: ForecastLine[];
}

const RISK: Record<BudgetPace['status'], number> = { over: 0, will_exceed: 1, ok: 2, no_budget: 3 };

/** Cómo va el mes: gasto proyectado a fin de mes y qué presupuestos se van a pasar. */
export async function getMonthForecast(today: string = todayString()): Promise<MonthForecast> {
  const month = today.slice(0, 7);
  const day = Number(today.slice(8, 10));
  const daysInMonth = daysInMonthOf(month);
  const totals = await monthTotals(month);
  const budgets = await listBudgetLines(month);
  const lines = budgets
    .map((b) => ({ name: b.name, budget: b.amount, spent: b.spent, pace: budgetPace(b.spent, b.amount, day, daysInMonth) }))
    .sort((a, b) => RISK[a.pace.status] - RISK[b.pace.status] || b.spent - a.spent);
  return {
    month, day, daysInMonth,
    income: totals.income,
    expense: totals.expense,
    projectedExpense: projectMonthEnd(totals.expense, day, daysInMonth),
    savingsRate: savingsRate(totals.income, totals.expense),
    lines,
  };
}

export interface StrategyDebtRow extends StrategyDebt { estimated: boolean }

/** Deudas activas para el simulador. Si no tienen cuota, se estima (interés del mes + 1 % del saldo). */
export async function listStrategyDebts(): Promise<StrategyDebtRow[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ id: string; name: string; balance: number; monthly_rate: number; monthly_payment: number | null }>(
    "SELECT id,name,balance,monthly_rate,monthly_payment FROM debts WHERE deleted_at IS NULL AND status='active' AND balance>0",
  );
  return rows.map((r) => {
    const given = r.monthly_payment != null && r.monthly_payment > 0;
    return {
      id: r.id, name: r.name, balance: r.balance, monthlyRate: r.monthly_rate,
      minPayment: given ? (r.monthly_payment as number) : Math.max(1, Math.round(r.balance * r.monthly_rate) + Math.round(r.balance * 0.01)),
      estimated: !given,
    };
  });
}