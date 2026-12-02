import { annualCosts, emergencyPlan, findAntExpenses, type AnnualReport, type AntReport, type EmergencyPlan } from '@finzen/core';
import { getDb } from './db';
import { getHealth } from './health';
import { listRecurring } from './recurring';

const DAY_MS = 86_400_000;
const EXCLUDED = "('cat_deudas','cat_transferencia','cat_transferencia_in','cat_cobro')";

/** Gastos hormiga de los últimos `days` días: compras de hasta $20.000 repetidas 4+ veces en el mismo comercio. */
export async function getAntReport(days = 90, now: number = Date.now()): Promise<AntReport> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ merchant: string | null; amount: number; occurred_at: number }>(
    `SELECT merchant, amount, occurred_at FROM transactions
     WHERE deleted_at IS NULL AND type='expense' AND status='posted' AND merchant IS NOT NULL AND amount<=? AND occurred_at>=?
       AND COALESCE(category_id,'') NOT IN ${EXCLUDED}`,
    [20_000, now - days * DAY_MS],
  );
  return findAntExpenses(rows.map((r) => ({ merchant: r.merchant, amount: r.amount, occurredAt: r.occurred_at })), days);
}

/** Costo anual de tus gastos fijos y cuánto pesan sobre tus ingresos promedio. */
export async function getAnnualFixed(): Promise<AnnualReport & { avgIncome: number }> {
  const [items, h] = await Promise.all([listRecurring(), getHealth()]);
  return { ...annualCosts(items.map((i) => ({ name: i.name, amount: i.amount })), h.avgIncome), avgIncome: h.avgIncome };
}

export interface EmergencyBase { avgExpense: number; liquid: number; free: number }

/** Datos para el plan de fondo de emergencia: gasto promedio, plata en cuentas y lo que te sobra al mes. */
export async function getEmergencyBase(): Promise<EmergencyBase> {
  const h = await getHealth();
  return { avgExpense: h.avgExpense, liquid: h.liquid, free: Math.max(0, h.avgIncome - h.avgExpense) };
}

export const planEmergency = (base: EmergencyBase, months: number, monthlySave: number): EmergencyPlan =>
  emergencyPlan(base.avgExpense, base.liquid, months, monthlySave);