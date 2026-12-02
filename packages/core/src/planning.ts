/**
 * Planeación: gastos fijos automáticos, metas de ahorro y flujo de caja proyectado.
 * Funciones puras (sin base de datos ni reloj): reciben "hoy" como 'YYYY-MM-DD' para poder probarse.
 */

const pad = (n: number, w = 2) => String(n).padStart(w, '0');
/** Suma meses a 'YYYY-MM-DD' recortando al último día del mes destino. */
function addMonthsClamped(date: string, n: number): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const idx = y * 12 + (m - 1) + n;
  const ny = Math.floor(idx / 12);
  const nm = (idx % 12) + 1;
  return `${pad(ny, 4)}-${pad(nm)}-${pad(Math.min(d, daysIn(ny, nm)))}`;
}
const daysIn = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

/** Fecha del día `day` en el mes 'YYYY-MM' (si el mes es más corto, su último día). */
export function dateInMonth(month: string, day: number): string {
  const m = /^(\d{4})-(\d{2})$/.exec(month);
  if (!m) throw new RangeError(`Mes inválido: ${month}`);
  const y = Number(m[1]);
  const mo = Number(m[2]);
  return `${pad(y, 4)}-${pad(mo)}-${pad(Math.min(Math.max(1, day), daysIn(y, mo)))}`;
}

/**
 * ¿Toca registrar hoy este gasto fijo? Sí si es automático, ya llegó (o pasó) su día en el mes actual
 * y todavía no se registró este mes. No rellena meses anteriores: solo el mes en curso.
 */
export function shouldApplyRecurring(r: { dayOfMonth: number; lastAppliedMonth: string | null; autoRegister: boolean }, today: string): boolean {
  if (!r.autoRegister) return false;
  const month = today.slice(0, 7);
  if (r.lastAppliedMonth === month) return false;
  return today >= dateInMonth(month, r.dayOfMonth);
}

// ───────────── Metas de ahorro ─────────────
export type GoalStatus = 'done' | 'on_track' | 'late' | 'no_date';
export interface GoalProgress {
  ratio: number;
  remaining: number;
  /** Cuánto apartar por mes para llegar a la fecha (null si no hay fecha o ya venció). */
  monthlyNeeded: number | null;
  monthsLeft: number | null;
  status: GoalStatus;
}

export function goalProgress(g: { target: number; saved: number; dueDate: string | null }, today: string): GoalProgress {
  const remaining = Math.max(0, g.target - g.saved);
  const ratio = g.target > 0 ? Math.min(1, g.saved / g.target) : 0;
  if (remaining === 0) return { ratio: 1, remaining: 0, monthlyNeeded: 0, monthsLeft: null, status: 'done' };
  if (!g.dueDate) return { ratio, remaining, monthlyNeeded: null, monthsLeft: null, status: 'no_date' };
  if (g.dueDate < today) return { ratio, remaining, monthlyNeeded: null, monthsLeft: 0, status: 'late' };
  // Meses completos que faltan, mínimo 1.
  let months = 0;
  while (months < 600 && addMonthsClamped(today, months + 1) <= g.dueDate) months++;
  const monthsLeft = Math.max(1, months);
  return { ratio, remaining, monthlyNeeded: Math.ceil(remaining / monthsLeft), monthsLeft, status: 'on_track' };
}

// ───────────── Flujo de caja ─────────────
export interface CashEvent { date: string; amount: number; label: string }
export interface CashPoint { date: string; balance: number }
export interface Cashflow {
  start: number;
  end: number;
  points: CashPoint[];
  events: CashEvent[];
  lowest: CashPoint;
  /** Primer día en que el saldo proyectado baja de 0 (null si nunca pasa). */
  firstShortfall: string | null;
}

export function addDays(date: string, n: number): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return `${pad(dt.getUTCFullYear(), 4)}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

/** Ocurrencias de un pago mensual (día fijo) dentro de [today, today+days]. */
export function monthlyOccurrences(dayOfMonth: number, today: string, days: number): string[] {
  const end = addDays(today, days);
  const out: string[] = [];
  let month = today.slice(0, 7);
  for (let i = 0; i < 40; i++) {
    const d = dateInMonth(month, dayOfMonth);
    if (d > end) break;
    if (d >= today) out.push(d);
    month = addMonthsClamped(`${month}-01`, 1).slice(0, 7);
  }
  return out;
}

/** Saldo día a día: parte del saldo actual y aplica los eventos con fecha en la ventana. */
export function projectCashflow(startBalance: number, events: CashEvent[], today: string, days: number): Cashflow {
  const end = addDays(today, days);
  const inWindow = events.filter((e) => e.date >= today && e.date <= end).sort((a, b) => a.date.localeCompare(b.date));
  const byDate = new Map<string, number>();
  for (const e of inWindow) byDate.set(e.date, (byDate.get(e.date) ?? 0) + e.amount);
  const points: CashPoint[] = [];
  let balance = startBalance;
  let lowest: CashPoint = { date: today, balance: startBalance };
  let firstShortfall: string | null = null;
  for (let i = 0; i <= days; i++) {
    const date = addDays(today, i);
    balance += byDate.get(date) ?? 0;
    points.push({ date, balance });
    if (balance < lowest.balance) lowest = { date, balance };
    if (balance < 0 && firstShortfall === null) firstShortfall = date;
  }
  return { start: startBalance, end: balance, points, events: inWindow, lowest, firstShortfall };
}