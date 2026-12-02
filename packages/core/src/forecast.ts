/** Proyecciones simples del mes en curso y tasa de ahorro. Funciones puras. */

/** Gasto proyectado a fin de mes según el ritmo diario actual. */
export function projectMonthEnd(spentSoFar: number, dayOfMonth: number, daysInMonth: number): number {
  if (dayOfMonth <= 0 || daysInMonth <= 0) return spentSoFar;
  const day = Math.min(dayOfMonth, daysInMonth);
  return Math.round((spentSoFar / day) * daysInMonth);
}

/** (ingresos - gastos) / ingresos; null si no hubo ingresos. Puede ser negativa. */
export function savingsRate(income: number, expense: number): number | null {
  return income > 0 ? (income - expense) / income : null;
}

export type PaceStatus = 'over' | 'will_exceed' | 'ok' | 'no_budget';
export interface BudgetPace { status: PaceStatus; projected: number; remaining: number }

/** ¿Se pasó el presupuesto, o se va a pasar al ritmo actual? */
export function budgetPace(spent: number, budget: number, dayOfMonth: number, daysInMonth: number): BudgetPace {
  if (budget <= 0) return { status: 'no_budget', projected: projectMonthEnd(spent, dayOfMonth, daysInMonth), remaining: 0 };
  const projected = projectMonthEnd(spent, dayOfMonth, daysInMonth);
  const remaining = budget - spent;
  if (spent > budget) return { status: 'over', projected, remaining };
  // Los primeros días el ritmo es poco fiable: solo avisa desde el día 5.
  if (dayOfMonth >= 5 && projected > budget) return { status: 'will_exceed', projected, remaining };
  return { status: 'ok', projected, remaining };
}

export function daysInMonthOf(month: string): number {
  const [y, m] = month.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}