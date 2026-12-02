/** "¿Cuánto puedo gastar hoy?" según lo que queda de tus presupuestos. Funciones puras. */
export interface DailyAllowance {
  remaining: number;
  daysLeft: number;
  /** Cuánto te corresponde gastar por día desde hoy (calculado al empezar el día). */
  perDay: number;
  /** Lo que aún puedes gastar hoy (negativo = ya te pasaste del día). */
  leftToday: number;
  status: 'ok' | 'tight' | 'over';
}

export function dailyAllowance(budgetTotal: number, spentMonth: number, spentToday: number, dayOfMonth: number, daysInMonth: number): DailyAllowance {
  const daysLeft = Math.max(1, daysInMonth - dayOfMonth + 1);
  const remaining = Math.max(0, budgetTotal - spentMonth);
  const remainingAtDawn = Math.max(0, budgetTotal - (spentMonth - spentToday));
  const perDay = Math.floor(remainingAtDawn / daysLeft);
  const leftToday = perDay - spentToday;
  const status = spentMonth > budgetTotal || leftToday < 0 ? 'over' : leftToday < perDay * 0.2 ? 'tight' : 'ok';
  return { remaining, daysLeft, perDay, leftToday, status };
}