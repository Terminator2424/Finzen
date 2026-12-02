/**
 * Simulador de estrategia de pago de deudas (avalancha vs bola de nieve) con un aporte extra mensual.
 * Presupuesto mensual constante = suma de mínimos + extra: al liquidar una deuda, su mínimo "rueda"
 * hacia la siguiente. Funciones puras.
 */
import { rankDebts, type PayoffMethod } from './debt';

export interface StrategyDebt { id: string; name: string; balance: number; monthlyRate: number; minPayment: number }
export interface StrategyResult {
  method: PayoffMethod;
  months: number;
  totalInterest: number;
  /** Orden y mes en que se liquida cada deuda. */
  order: { id: string; name: string; month: number }[];
  neverPaysOff: boolean;
}

const MAX_MONTHS = 600;

export function simulateStrategy(debts: StrategyDebt[], extra: number, method: PayoffMethod): StrategyResult {
  const active = debts.filter((d) => d.balance > 0);
  const bal = new Map(active.map((d) => [d.id, d.balance]));
  const budget = active.reduce((s, d) => s + Math.max(0, d.minPayment), 0) + Math.max(0, extra);
  const order: StrategyResult['order'] = [];
  let totalInterest = 0;
  let months = 0;

  const remaining = () => active.filter((d) => (bal.get(d.id) ?? 0) > 0);
  while (remaining().length > 0 && months < MAX_MONTHS) {
    months++;
    for (const d of remaining()) {
      const interest = Math.round((bal.get(d.id) ?? 0) * d.monthlyRate);
      totalInterest += interest;
      bal.set(d.id, (bal.get(d.id) ?? 0) + interest);
    }
    let available = budget;
    for (const d of remaining()) {
      const pay = Math.min(bal.get(d.id) ?? 0, Math.max(0, d.minPayment), available);
      bal.set(d.id, (bal.get(d.id) ?? 0) - pay);
      available -= pay;
    }
    const ranked = rankDebts(remaining().map((d) => ({ id: d.id, balance: bal.get(d.id) ?? 0, monthlyRate: d.monthlyRate })), method);
    for (const r of ranked) {
      if (available <= 0) break;
      const pay = Math.min(bal.get(r.id) ?? 0, available);
      bal.set(r.id, (bal.get(r.id) ?? 0) - pay);
      available -= pay;
    }
    for (const d of active) {
      if ((bal.get(d.id) ?? 0) <= 0 && !order.some((o) => o.id === d.id)) order.push({ id: d.id, name: d.name, month: months });
    }
  }
  const neverPaysOff = remaining().length > 0;
  return { method, months: neverPaysOff ? 0 : months, totalInterest: neverPaysOff ? 0 : totalInterest, order, neverPaysOff };
}

export interface StrategyComparison { avalanche: StrategyResult; snowball: StrategyResult; interestDifference: number; monthsDifference: number }

export function compareStrategies(debts: StrategyDebt[], extra: number): StrategyComparison {
  const avalanche = simulateStrategy(debts, extra, 'avalanche');
  const snowball = simulateStrategy(debts, extra, 'snowball');
  return {
    avalanche, snowball,
    interestDifference: snowball.totalInterest - avalanche.totalInterest,
    monthsDifference: snowball.months - avalanche.months,
  };
}