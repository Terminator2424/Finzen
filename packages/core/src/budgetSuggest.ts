/** Sugiere presupuestos por categoría a partir de lo que realmente gastaste. Funciones puras. */
export interface CategoryHistory { categoryId: string; name: string; /** Gasto de cada mes reciente (0 si no hubo). */ months: number[] }
export interface BudgetSuggestion { categoryId: string; name: string; average: number; suggested: number; current: number | null }

/** Promedio de los meses con gasto + margen, redondeado hacia arriba al múltiplo `step`. Null si hay menos de `minMonths` meses con gasto. */
export function suggestAmount(months: number[], opts: { margin?: number; step?: number; minMonths?: number } = {}): { average: number; suggested: number } | null {
  const margin = opts.margin ?? 0.1;
  const step = opts.step ?? 10_000;
  const used = months.filter((m) => m > 0);
  if (used.length < (opts.minMonths ?? 2)) return null;
  const average = Math.round(used.reduce((s, m) => s + m, 0) / used.length);
  return { average, suggested: Math.ceil(Math.round(average * (1 + margin)) / step) * step };
}

/** Sugerencias ordenadas de mayor a menor; omite las que ya tienen un presupuesto parecido (±10 %). */
export function suggestBudgets(history: CategoryHistory[], existing: Map<string, number>): BudgetSuggestion[] {
  const out: BudgetSuggestion[] = [];
  for (const h of history) {
    const r = suggestAmount(h.months);
    if (!r) continue;
    const current = existing.get(h.categoryId) ?? null;
    if (current != null && Math.abs(current - r.suggested) <= current * 0.1) continue;
    out.push({ categoryId: h.categoryId, name: h.name, average: r.average, suggested: r.suggested, current });
  }
  return out.sort((a, b) => b.suggested - a.suggested);
}