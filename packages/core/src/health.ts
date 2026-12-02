/** Salud financiera: tres indicadores simples y un puntaje 0-100. Funciones puras. */
export interface HealthInput {
  /** Promedios mensuales de los últimos meses con datos. */
  avgIncome: number;
  avgExpense: number;
  /** Plata disponible en cuentas (efectivo, ahorros, billeteras). */
  liquid: number;
  /** Suma de cuotas mensuales de deudas. */
  monthlyDebtPayments: number;
}

export interface HealthReport {
  savingsRate: number | null;
  emergencyMonths: number | null;
  debtToIncome: number | null;
  /** Subpuntajes 0-100 (null = sin datos para calcularlo). */
  scores: { savings: number | null; emergency: number | null; debt: number | null };
  score: number | null;
  level: 'sin_datos' | 'critica' | 'mejorable' | 'buena' | 'excelente';
  /** Indicador más débil, para dar un consejo. */
  weakest: 'savings' | 'emergency' | 'debt' | null;
}

const clamp = (x: number, lo = 0, hi = 100) => Math.min(hi, Math.max(lo, x));
/** Interpola: x<=a → 0, x>=b → 100 (o al revés si a>b). */
const lin = (x: number, a: number, b: number) => clamp(((x - a) / (b - a)) * 100);

const WEIGHTS = { savings: 0.35, emergency: 0.35, debt: 0.3 } as const;

export function healthReport(i: HealthInput): HealthReport {
  const savingsRate = i.avgIncome > 0 ? (i.avgIncome - i.avgExpense) / i.avgIncome : null;
  const emergencyMonths = i.avgExpense > 0 ? i.liquid / i.avgExpense : null;
  const debtToIncome = i.avgIncome > 0 ? i.monthlyDebtPayments / i.avgIncome : null;

  const scores = {
    savings: savingsRate == null ? null : Math.round(lin(savingsRate, 0, 0.2)),
    emergency: emergencyMonths == null ? null : Math.round(lin(emergencyMonths, 0, 6)),
    debt: debtToIncome == null ? null : Math.round(lin(debtToIncome, 0.5, 0.15)),
  };

  const parts = (Object.keys(scores) as (keyof typeof scores)[]).filter((k) => scores[k] != null);
  if (parts.length === 0) return { savingsRate, emergencyMonths, debtToIncome, scores, score: null, level: 'sin_datos', weakest: null };

  const totalW = parts.reduce((s, k) => s + WEIGHTS[k], 0);
  const score = Math.round(parts.reduce((s, k) => s + (scores[k] as number) * WEIGHTS[k], 0) / totalW);
  const weakest = parts.reduce((a, b) => ((scores[b] as number) < (scores[a] as number) ? b : a), parts[0] as keyof typeof scores);
  const level = score >= 80 ? 'excelente' : score >= 60 ? 'buena' : score >= 35 ? 'mejorable' : 'critica';
  return { savingsRate, emergencyMonths, debtToIncome, scores, score, level, weakest };
}

export const HEALTH_TIPS: Record<'savings' | 'emergency' | 'debt', string> = {
  savings: 'Tu mayor oportunidad es ahorrar más: apunta a guardar al menos el 20 % de tus ingresos. Revisa tus gastos más grandes en "Cómo va el mes".',
  emergency: 'Tu fondo de emergencia es corto. Crea una meta de ahorro hasta cubrir 6 meses de gastos; empieza por 1 mes.',
  debt: 'Tus cuotas pesan mucho sobre tus ingresos. Prueba el simulador de avalancha o bola de nieve con un pago extra.',
};