/**
 * Nómina colombiana (empleado dependiente): neto mensual y provisiones de prestaciones. Orientativo:
 * no incluye retención en la fuente, libranzas ni otras deducciones. Constantes 2026 (Decretos 1469 y 1470 de 2025).
 */
export const SMMLV_2026 = 1_750_905;
export const AUXILIO_TRANSPORTE_2026 = 249_095;

export interface PayrollInput { salary: number; smmlv?: number; transportAid?: number }
export interface PayrollResult {
  salary: number;
  transportAid: number;
  health: number;
  pension: number;
  solidarity: number;
  net: number;
  /** Provisiones mensuales: lo que el empleador debe causar cada mes. */
  monthly: { cesantias: number; interesesCesantias: number; prima: number; vacaciones: number };
  /** Lo que recibirías por prima en cada semestre (junio y diciembre). */
  primaSemestral: number;
}

/** Fondo de Solidaridad Pensional: 1 % desde 4 SMMLV, subiendo 0,2 puntos por cada SMMLV desde 16 hasta 2 % en 20+. */
export function solidarityRate(salary: number, smmlv: number): number {
  const x = salary / smmlv;
  if (x < 4) return 0;
  if (x < 16) return 0.01;
  if (x < 17) return 0.012;
  if (x < 18) return 0.014;
  if (x < 19) return 0.016;
  if (x < 20) return 0.018;
  return 0.02;
}

export function payrollBreakdown(i: PayrollInput): PayrollResult {
  const smmlv = i.smmlv ?? SMMLV_2026;
  const salary = Math.max(0, Math.round(i.salary));
  const aidFull = i.transportAid ?? AUXILIO_TRANSPORTE_2026;
  const transportAid = salary > 0 && salary <= 2 * smmlv ? aidFull : 0;
  const health = Math.round(salary * 0.04);
  const pension = Math.round(salary * 0.04);
  const solidarity = Math.round(salary * solidarityRate(salary, smmlv));
  const net = salary + transportAid - health - pension - solidarity;
  const base = salary + transportAid;
  const cesantias = Math.round(base / 12);
  return {
    salary, transportAid, health, pension, solidarity, net,
    monthly: { cesantias, interesesCesantias: Math.round(cesantias * 0.12), prima: Math.round(base / 12), vacaciones: Math.round(salary / 24) },
    primaSemestral: Math.round(base / 2),
  };
}