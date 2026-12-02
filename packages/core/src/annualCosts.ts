/** Costo anual de los gastos fijos y su peso sobre los ingresos. Funciones puras. */
export interface AnnualItem { name: string; monthly: number; annual: number; share: number | null }
export interface AnnualReport { items: AnnualItem[]; monthly: number; annual: number; share: number | null }

export function annualCosts(items: { name: string; amount: number }[], monthlyIncome: number): AnnualReport {
  const rows = items
    .filter((i) => i.amount > 0)
    .map((i) => ({ name: i.name, monthly: i.amount, annual: i.amount * 12, share: monthlyIncome > 0 ? i.amount / monthlyIncome : null }))
    .sort((a, b) => b.monthly - a.monthly);
  const monthly = rows.reduce((s, r) => s + r.monthly, 0);
  return { items: rows, monthly, annual: monthly * 12, share: monthlyIncome > 0 ? monthly / monthlyIncome : null };
}