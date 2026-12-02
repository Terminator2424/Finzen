/** "¿Puedo comprar esto?": cuota, costo total y veredicto según tu situación. Funciones puras. */
export interface PurchaseInput { price: number; installments: number; monthlyRate: number }
export interface FinanceState {
  /** Plata en cuentas hoy. */
  liquid: number;
  /** Saldo proyectado más bajo en los próximos 30 días (con gastos fijos y cuotas ya programadas). */
  lowestNext30: number;
  /** Ingreso promedio menos gasto promedio mensual (lo que realmente te sobra). */
  freeMonthly: number;
  avgExpense: number;
}

export interface Plan { monthlyPayment: number; totalCost: number; interest: number }

/** Cuota fija (sistema francés). Con tasa 0 es precio / cuotas. */
export function purchasePlan(p: PurchaseInput): Plan {
  const n = Math.max(1, Math.round(p.installments));
  if (n === 1) return { monthlyPayment: p.price, totalCost: p.price, interest: 0 };
  const r = p.monthlyRate;
  const pmt = r > 0 ? (p.price * r) / (1 - Math.pow(1 + r, -n)) : p.price / n;
  const monthlyPayment = Math.round(pmt);
  const totalCost = monthlyPayment * n;
  return { monthlyPayment, totalCost, interest: totalCost - p.price };
}

export type Verdict = 'si' | 'cuidado' | 'no';
export interface Affordability { verdict: Verdict; plan: Plan; reasons: string[] }

const cop = (n: number) => `$${Math.round(n).toLocaleString('es-CO')}`;

export function canAfford(p: PurchaseInput, s: FinanceState): Affordability {
  const plan = purchasePlan(p);
  const n = Math.max(1, Math.round(p.installments));
  const reasons: string[] = [];
  let verdict: Verdict = 'si';
  const worsen = (v: Verdict) => { if (v === 'no' || (v === 'cuidado' && verdict === 'si')) verdict = v; };

  if (n === 1) {
    if (s.lowestNext30 - p.price < 0) {
      worsen('no');
      reasons.push(`Pagándolo hoy tu saldo quedaría en ${cop(s.lowestNext30 - p.price)} cuando lleguen tus pagos de los próximos 30 días.`);
    }
    const monthsAfter = s.avgExpense > 0 ? (s.liquid - p.price) / s.avgExpense : null;
    if (monthsAfter != null && monthsAfter < 3 && s.lowestNext30 - p.price >= 0) {
      worsen('cuidado');
      reasons.push(`Te quedarías con ${Math.max(0, monthsAfter).toFixed(1)} meses de gastos cubiertos (lo sano es 3 o más).`);
    }
  } else {
    if (s.freeMonthly <= 0) {
      worsen('no');
      reasons.push('Hoy no te sobra plata al mes, así que no hay de dónde pagar la cuota.');
    } else if (plan.monthlyPayment > s.freeMonthly) {
      worsen('no');
      reasons.push(`La cuota de ${cop(plan.monthlyPayment)} es mayor que lo que te sobra al mes (${cop(s.freeMonthly)}).`);
    } else if (plan.monthlyPayment > s.freeMonthly * 0.5) {
      worsen('cuidado');
      reasons.push(`La cuota se come más de la mitad de lo que te sobra al mes (${cop(s.freeMonthly)}).`);
    }
    if (plan.interest > 0) reasons.push(`Pagarías ${cop(plan.interest)} en intereses (${cop(plan.totalCost)} en total).`);
    if (plan.interest > p.price * 0.2) worsen('cuidado');
  }
  if (reasons.length === 0) reasons.push('Cabe en tu presupuesto sin comprometer tus próximos pagos.');
  return { verdict, plan, reasons };
}