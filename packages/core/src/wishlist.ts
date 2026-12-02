/** Lista de deseos: en cuántos meses puedes comprar cada cosa, en orden de prioridad. Funciones puras. */
export interface WishItem { id: string; name: string; price: number; priority: number; createdAt: number }
export interface WishPlanRow { id: string; name: string; price: number; priority: number; /** Meses desde hoy; 0 = ya alcanza; null = sin ahorro mensual. */ months: number | null }

/** Orden: prioridad 1 primero; a igual prioridad, la más barata antes (cierras antes) y luego la más antigua. */
export function orderWishlist(items: WishItem[]): WishItem[] {
  return [...items].sort((a, b) => a.priority - b.priority || a.price - b.price || a.createdAt - b.createdAt);
}

/**
 * Compra los deseos de uno en uno: cada uno se paga con lo ahorrado acumulado.
 * `available` = plata que ya puedes usar hoy; `monthly` = lo que ahorras al mes.
 */
export function planWishlist(items: WishItem[], available: number, monthly: number): WishPlanRow[] {
  let cumulative = 0;
  return orderWishlist(items).map((it) => {
    cumulative += it.price;
    const missing = cumulative - Math.max(0, available);
    const months = missing <= 0 ? 0 : monthly > 0 ? Math.ceil(missing / monthly) : null;
    return { id: it.id, name: it.name, price: it.price, priority: it.priority, months };
  });
}