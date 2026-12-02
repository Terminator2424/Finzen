import { planWishlist, type WishPlanRow } from '@finzen/core';
import { getDb } from './db';
import { getHealth } from './health';
import { uid } from './repo';

export interface WishRow { id: string; name: string; price: number; priority: number; created_at: number }

export async function listWishlist(): Promise<WishRow[]> {
  const db = await getDb();
  return db.getAllAsync<WishRow>('SELECT id,name,price,priority,created_at FROM wishlist WHERE deleted_at IS NULL AND bought_at IS NULL ORDER BY priority, price');
}

export async function addWish(name: string, price: number, priority: 1 | 2 | 3): Promise<void> {
  const value = Math.round(price);
  if (!name.trim() || value <= 0) throw new Error('Nombre y precio mayores a cero');
  const db = await getDb();
  const now = Date.now();
  await db.runAsync(
    'INSERT INTO wishlist (id,name,price,priority,bought_at,created_at,updated_at,deleted_at) VALUES (?,?,?,?,NULL,?,?,NULL)',
    [uid(), name.trim(), value, priority, now, now],
  );
}

export async function markBought(id: string): Promise<void> {
  const db = await getDb();
  const now = Date.now();
  await db.runAsync('UPDATE wishlist SET bought_at=?, updated_at=? WHERE id=?', [now, now, id]);
}

export async function deleteWish(id: string): Promise<void> {
  const db = await getDb();
  const now = Date.now();
  await db.runAsync('UPDATE wishlist SET deleted_at=?, updated_at=? WHERE id=?', [now, now, id]);
}

export interface WishView { rows: WishPlanRow[]; available: number; monthly: number; reserve: number }

/**
 * Cuándo puedes comprar cada deseo. Se protege un colchón de 3 meses de gastos: solo lo que tienes por encima
 * de ese colchón cuenta como disponible, y cada mes se suma lo que te sobra (ingresos - gastos promedio).
 */
export async function getWishPlan(): Promise<WishView> {
  const [items, h] = await Promise.all([listWishlist(), getHealth()]);
  const reserve = h.avgExpense * 3;
  const available = Math.max(0, h.liquid - reserve);
  const monthly = Math.max(0, h.avgIncome - h.avgExpense);
  const rows = planWishlist(items.map((i) => ({ id: i.id, name: i.name, price: i.price, priority: i.priority, createdAt: i.created_at })), available, monthly);
  return { rows, available, monthly, reserve };
}