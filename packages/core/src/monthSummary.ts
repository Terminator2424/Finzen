/** Resumen del mes en frases claras, comparado con el mes anterior. Funciones puras. */
export interface MonthFigures { income: number; expense: number }
export interface CategoryFigure { name: string; total: number }
export interface MonthSummary {
  saved: number;
  savingsRate: number | null;
  expenseChange: number | null;
  topCategories: { name: string; total: number; share: number }[];
  highlights: string[];
}

const pctText = (x: number) => `${Math.abs(Math.round(x * 100))} %`;

export function summarizeMonth(cur: MonthFigures, prev: MonthFigures | null, categories: CategoryFigure[], topN = 3): MonthSummary {
  const saved = cur.income - cur.expense;
  const savingsRate = cur.income > 0 ? saved / cur.income : null;
  const expenseChange = prev && prev.expense > 0 ? (cur.expense - prev.expense) / prev.expense : null;

  const sorted = categories.filter((c) => c.total > 0).sort((a, b) => b.total - a.total);
  const totalCat = sorted.reduce((s, c) => s + c.total, 0);
  const topCategories = sorted.slice(0, topN).map((c) => ({ name: c.name, total: c.total, share: totalCat > 0 ? c.total / totalCat : 0 }));

  const highlights: string[] = [];
  if (cur.income === 0 && cur.expense === 0) {
    highlights.push('Todavía no hay movimientos este mes.');
    return { saved, savingsRate, expenseChange, topCategories, highlights };
  }
  if (savingsRate != null) {
    highlights.push(saved >= 0 ? `Ahorraste el ${pctText(savingsRate)} de tus ingresos.` : `Gastaste ${pctText(savingsRate)} más de lo que ingresó.`);
  } else {
    highlights.push('No registraste ingresos este mes.');
  }
  if (expenseChange != null) {
    if (Math.abs(expenseChange) < 0.03) highlights.push('Tus gastos están casi igual que el mes pasado.');
    else highlights.push(expenseChange > 0 ? `Gastaste ${pctText(expenseChange)} más que el mes pasado.` : `Gastaste ${pctText(expenseChange)} menos que el mes pasado.`);
  }
  const top = topCategories[0];
  if (top) highlights.push(`Tu mayor gasto fue ${top.name} (${pctText(top.share)} del total).`);
  return { saved, savingsRate, expenseChange, topCategories, highlights };
}