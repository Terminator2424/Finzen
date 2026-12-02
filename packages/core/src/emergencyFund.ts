/** Plan de fondo de emergencia. Funciones puras. */
export interface EmergencyPlan { target: number; missing: number; coverageMonths: number | null; monthsToReach: number | null; done: boolean }

export function emergencyPlan(avgExpense: number, liquid: number, targetMonths: number, monthlySave: number): EmergencyPlan {
  const target = Math.round(avgExpense * Math.max(0, targetMonths));
  const missing = Math.max(0, target - Math.max(0, liquid));
  const coverageMonths = avgExpense > 0 ? Math.max(0, liquid) / avgExpense : null;
  const done = target > 0 && missing === 0;
  const monthsToReach = done ? 0 : monthlySave > 0 && target > 0 ? Math.ceil(missing / monthlySave) : null;
  return { target, missing, coverageMonths, monthsToReach, done };
}