import { addMonthKey, monthKey, suggestBudgets, type BudgetSuggestion } from '@finzen/core';
import { budgetAmounts, setBudget, spendingByCategory } from './transactions';

const MONTHS_BACK = 3;

/** Presupuestos sugeridos según lo gastado en los últimos 3 meses completos. */
export async function getBudgetSuggestions(month: string = monthKey()): Promise<BudgetSuggestion[]> {
  const perMonth = [];
  for (let k = 1; k <= MONTHS_BACK; k++) perMonth.push(await spendingByCategory(addMonthKey(month, -k)));
  const byCat = new Map<string, { name: string; months: number[] }>();
  perMonth.forEach((rows, idx) => {
    for (const r of rows) {
      const e = byCat.get(r.categoryId) ?? { name: r.name, months: Array.from({ length: MONTHS_BACK }, () => 0) };
      e.months[idx] = r.total;
      byCat.set(r.categoryId, e);
    }
  });
  const history = [...byCat.entries()].map(([categoryId, v]) => ({ categoryId, name: v.name, months: v.months }));
  return suggestBudgets(history, await budgetAmounts());
}

/** Aplica sugerencias como presupuesto mensual fijo. Devuelve cuántas aplicó. */
export async function applySuggestions(list: BudgetSuggestion[]): Promise<number> {
  for (const s of list) await setBudget(s.categoryId, s.suggested);
  return list.length;
}