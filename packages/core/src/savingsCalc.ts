/** Calculadora de ahorro/inversión con tasa efectiva anual (EA). Funciones puras. */
const monthlyRate = (ea: number) => Math.pow(1 + ea, 1 / 12) - 1;

/** Valor futuro con aporte mensual al final de cada mes. `ea` como proporción (0.10 = 10 % EA). */
export function futureValue(initial: number, monthly: number, ea: number, months: number): number {
  const r = monthlyRate(ea);
  const n = Math.max(0, Math.round(months));
  if (r === 0) return Math.round(initial + monthly * n);
  const g = Math.pow(1 + r, n);
  return Math.round(initial * g + (monthly * (g - 1)) / r);
}

/** Meses para llegar a `target`; null si no se llega (aporte 0 sin rendimiento suficiente). Máximo 100 años. */
export function monthsToGoal(target: number, initial: number, monthly: number, ea: number): number | null {
  if (initial >= target) return 0;
  const r = monthlyRate(ea);
  let bal = initial;
  for (let m = 1; m <= 1200; m++) {
    bal = bal * (1 + r) + monthly;
    if (bal >= target) return m;
  }
  return null;
}

/** Aporte mensual para llegar a `target` en `months` meses. */
export function monthlyForGoal(target: number, initial: number, months: number, ea: number): number {
  const n = Math.max(1, Math.round(months));
  const r = monthlyRate(ea);
  const need = target - initial * Math.pow(1 + r, n);
  if (need <= 0) return 0;
  if (r === 0) return Math.ceil(need / n);
  return Math.ceil((need * r) / (Math.pow(1 + r, n) - 1));
}