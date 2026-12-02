/** Simulador de crédito (cuota fija) con abono extra opcional, y conversión de tasas. Funciones puras. */
export interface LoanRow { month: number; payment: number; interest: number; principal: number; balance: number }
export interface LoanResult { payment: number; months: number; totalInterest: number; totalPaid: number; rows: LoanRow[] }

/** Tasa efectiva anual (0.2 = 20 %) → mensual. */
export const eaToMonthly = (ea: number) => Math.pow(1 + ea, 1 / 12) - 1;
/** Tasa mensual → efectiva anual. */
export const monthlyToEa = (m: number) => Math.pow(1 + m, 12) - 1;
/** Tasa nominal anual mes vencido (mensual × 12) → mensual. */
export const nominalToMonthly = (nominalAnnual: number) => nominalAnnual / 12;

export function loanPayment(principal: number, monthlyRate: number, months: number): number {
  const n = Math.max(1, Math.round(months));
  if (monthlyRate === 0) return Math.round(principal / n);
  return Math.round((principal * monthlyRate) / (1 - Math.pow(1 + monthlyRate, -n)));
}

/** Tabla mes a mes. Con `extra` mensual el crédito termina antes. */
export function loanSchedule(principal: number, monthlyRate: number, months: number, extra = 0): LoanResult {
  const payment = loanPayment(principal, monthlyRate, months);
  const rows: LoanRow[] = [];
  let balance = principal;
  let totalInterest = 0;
  for (let m = 1; m <= Math.max(1, Math.round(months)) + 1 && balance > 0; m++) {
    const interest = Math.round(balance * monthlyRate);
    let pay = payment + Math.max(0, extra);
    if (pay > balance + interest || m >= Math.round(months)) pay = balance + interest;
    const princ = pay - interest;
    balance = Math.max(0, balance - princ);
    totalInterest += interest;
    rows.push({ month: m, payment: pay, interest, principal: princ, balance });
  }
  return { payment, months: rows.length, totalInterest, totalPaid: Math.round(principal) + totalInterest, rows };
}