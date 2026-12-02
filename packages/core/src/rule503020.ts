/** Regla 50/30/20: necesidades / gustos / ahorro. Funciones puras. */
export type Bucket = 'needs' | 'wants';

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
// Primero se miran los "gustos" para que "restaurantes" no caiga en "comida".
const WANTS = ['restaurante', 'domicilio', 'antojo', 'cafe', 'ocio', 'entretenimiento', 'diversion', 'ropa', 'compras', 'viaje', 'suscripcion', 'streaming', 'licor', 'bar', 'regalo', 'belleza', 'juego'];
const NEEDS = ['arriendo', 'alquiler', 'hipoteca', 'vivienda', 'hogar', 'servicio', 'agua', 'energia', 'luz', 'gas', 'internet', 'celular', 'mercado', 'supermercado', 'comida', 'salud', 'medic', 'farmacia', 'transporte', 'gasolina', 'bus', 'educacion', 'colegio', 'universidad', 'seguro', 'impuesto', 'deuda', 'cuota'];

/** Clasifica una categoría por su nombre: necesidad o gusto (lo desconocido cuenta como gusto). */
export function classifyBucket(name: string): Bucket {
  const n = norm(name);
  if (WANTS.some((w) => n.includes(w))) return 'wants';
  if (NEEDS.some((w) => n.includes(w))) return 'needs';
  return 'wants';
}

export interface RuleLine { amount: number; pct: number | null; target: number; ok: boolean | null }
export interface RuleResult { income: number; needs: RuleLine; wants: RuleLine; savings: RuleLine }

export function evaluateRule(income: number, spend: { name: string; total: number }[]): RuleResult {
  let needs = 0;
  let wants = 0;
  for (const s of spend) {
    if (s.total <= 0) continue;
    if (classifyBucket(s.name) === 'needs') needs += s.total;
    else wants += s.total;
  }
  const savings = Math.max(0, income - needs - wants);
  const pct = (x: number) => (income > 0 ? x / income : null);
  const line = (amount: number, target: number, kind: 'max' | 'min'): RuleLine => {
    const p = pct(amount);
    return { amount, pct: p, target, ok: p == null ? null : kind === 'max' ? p <= target : p >= target };
  };
  return { income, needs: line(needs, 0.5, 'max'), wants: line(wants, 0.3, 'max'), savings: line(savings, 0.2, 'min') };
}