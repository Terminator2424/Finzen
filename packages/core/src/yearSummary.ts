/** Resumen del año a partir de totales mensuales. Funciones puras. */
export interface MonthTotal { month: string; income: number; expense: number }
export interface YearSummary {
  months: (MonthTotal & { saved: number })[];
  income: number;
  expense: number;
  saved: number;
  avgExpense: number;
  best: (MonthTotal & { saved: number }) | null;
  worst: (MonthTotal & { saved: number }) | null;
  maxExpense: number;
}

export function summarizeYear(list: MonthTotal[]): YearSummary {
  const months = list.filter((m) => m.income > 0 || m.expense > 0).map((m) => ({ ...m, saved: m.income - m.expense }));
  const income = months.reduce((s, m) => s + m.income, 0);
  const expense = months.reduce((s, m) => s + m.expense, 0);
  const maxExpense = months.reduce((mx, m) => Math.max(mx, m.expense), 0);
  if (months.length === 0) return { months, income, expense, saved: 0, avgExpense: 0, best: null, worst: null, maxExpense };
  const best = months.reduce((a, b) => (b.saved > a.saved ? b : a), months[0] as (typeof months)[number]);
  const worst = months.reduce((a, b) => (b.saved < a.saved ? b : a), months[0] as (typeof months)[number]);
  return { months, income, expense, saved: income - expense, avgExpense: Math.round(expense / months.length), best, worst, maxExpense };
}