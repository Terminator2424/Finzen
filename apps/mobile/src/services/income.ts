import { getDb } from './db';
import { uid } from './repo';

export interface IncomeSource { id: string; name: string; amount: number; day_of_month: number }

export async function listIncome(): Promise<IncomeSource[]> {
  const db = await getDb();
  return db.getAllAsync<IncomeSource>(
    'SELECT id,name,amount,day_of_month FROM income_sources WHERE deleted_at IS NULL AND is_active=1 ORDER BY day_of_month, name',
  );
}

/** Ingreso que se repite cada mes (sueldo, arriendo recibido...). Para pago quincenal crea dos, uno por día. */
export async function addIncome(name: string, amount: number, day: number): Promise<void> {
  const value = Math.round(amount);
  if (!name.trim() || value <= 0 || !Number.isInteger(day) || day < 1 || day > 31) throw new Error('Nombre, monto mayor a 0 y día del 1 al 31');
  const db = await getDb();
  const now = Date.now();
  await db.runAsync(
    'INSERT INTO income_sources (id,name,amount,day_of_month,is_active,created_at,updated_at,deleted_at) VALUES (?,?,?,?,1,?,?,NULL)',
    [uid(), name.trim(), value, day, now, now],
  );
}

export async function deleteIncome(id: string): Promise<void> {
  const db = await getDb();
  const now = Date.now();
  await db.runAsync('UPDATE income_sources SET deleted_at=?, updated_at=? WHERE id=?', [now, now, id]);
}

export const totalIncome = (list: IncomeSource[]) => list.reduce((s, i) => s + i.amount, 0);