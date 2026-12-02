import { addMonthKey, monthKey, summarizeMonth, type MonthSummary } from '@finzen/core';
import { monthTotals, spendingByCategory } from './transactions';

/** Resumen de un mes (por defecto el actual) comparado con el anterior. */
export async function getMonthSummary(month: string = monthKey()): Promise<MonthSummary & { month: string; income: number; expense: number }> {
  const cur = await monthTotals(month);
  const prev = await monthTotals(addMonthKey(month, -1));
  const cats = await spendingByCategory(month);
  const prevFigures = prev.income > 0 || prev.expense > 0 ? { income: prev.income, expense: prev.expense } : null;
  const summary = summarizeMonth({ income: cur.income, expense: cur.expense }, prevFigures, cats.map((c) => ({ name: c.name, total: c.total })));
  return { ...summary, month, income: cur.income, expense: cur.expense };
}