import type { FinanceState } from '@finzen/core';
import { getHealth } from './health';
import { getCashflow } from './planning';

/** Foto de tu situación para decidir una compra: saldo, punto más bajo de 30 días y lo que te sobra al mes. */
export async function getFinanceState(): Promise<FinanceState> {
  const h = await getHealth();
  const cf = await getCashflow(30);
  return {
    liquid: h.liquid,
    lowestNext30: cf.lowest.balance,
    freeMonthly: h.avgIncome - h.avgExpense,
    avgExpense: h.avgExpense,
  };
}