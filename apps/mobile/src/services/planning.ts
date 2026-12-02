import { addDays, goalProgress, monthlyOccurrences, projectCashflow, shouldApplyRecurring, todayString, type CashEvent, type Cashflow } from '@finzen/core';
import { getDb } from './db';
import { patchRow, softDelete, uid, writeRow } from './repo';
import { budgetCarryover, createTransaction, createTransfer, deleteTransaction } from './transactions';

// ───────────── Gastos fijos automáticos ─────────────
const AUTO_TAG = 'auto:fijo:';

interface DueRow { id: string; name: string; amount: number; day_of_month: number; category_id: string | null; account_id: string | null; last_applied_month: string | null }

/**
 * Registra como gasto real los gastos fijos automáticos cuyo día ya llegó este mes.
 * Idempotente: marca el mes ANTES de crear el gasto y lo revierte si falla, así nunca duplica.
 * Devuelve cuántos registró.
 */
export async function applyDueRecurring(today: string = todayString()): Promise<number> {
  const db = await getDb();
  const rows = await db.getAllAsync<DueRow>(
    'SELECT id,name,amount,day_of_month,category_id,account_id,last_applied_month FROM recurring_expenses WHERE deleted_at IS NULL AND is_active=1 AND auto_register=1',
  );
  const month = today.slice(0, 7);
  let n = 0;
  for (const r of rows) {
    if (!shouldApplyRecurring({ dayOfMonth: r.day_of_month, lastAppliedMonth: r.last_applied_month, autoRegister: true }, today)) continue;
    await patchRow(db, 'recurring_expenses', r.id, { last_applied_month: month });
    try {
      await createTransaction({
        type: 'expense', amount: r.amount, merchant: r.name, categoryId: r.category_id, accountId: r.account_id,
        note: `${AUTO_TAG}${r.id}:${month}`, source: 'manual', paymentMethod: 'debit',
      });
      n++;
    } catch {
      await patchRow(db, 'recurring_expenses', r.id, { last_applied_month: r.last_applied_month });
    }
  }
  return n;
}

export interface AutoApplied { txId: string; name: string; amount: number; recurringId: string; month: string }

/** Gastos que el sistema registró solo este mes (para mostrar y poder deshacer). */
export async function listAutoApplied(month: string = todayString().slice(0, 7)): Promise<AutoApplied[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ id: string; merchant: string | null; amount: number; note: string }>(
    "SELECT id,merchant,amount,note FROM transactions WHERE deleted_at IS NULL AND note LIKE ? ORDER BY occurred_at DESC",
    [`${AUTO_TAG}%:${month}`],
  );
  return rows.map((r) => ({ txId: r.id, name: r.merchant ?? 'Gasto fijo', amount: r.amount, recurringId: r.note.slice(AUTO_TAG.length).split(':')[0] ?? '', month }));
}

/** Deshace un registro automático: borra el gasto (devuelve el saldo) y libera el mes. */
export async function undoAutoApplied(a: AutoApplied): Promise<void> {
  await deleteTransaction(a.txId);
  const db = await getDb();
  await patchRow(db, 'recurring_expenses', a.recurringId, { last_applied_month: null });
}

export async function setRecurringAuto(id: string, auto: boolean): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(() => patchRow(db, 'recurring_expenses', id, { auto_register: auto ? 1 : 0 }));
}

/** Cuenta de la que sale el gasto fijo (null = cuenta por defecto). */
export async function setRecurringAccount(id: string, accountId: string | null): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(() => patchRow(db, 'recurring_expenses', id, { account_id: accountId }));
}

// ───────────── Metas de ahorro (solo locales) ─────────────
export interface Goal { id: string; name: string; target: number; saved: number; due_date: string | null; account_id: string | null }

export async function listGoals(): Promise<Goal[]> {
  const db = await getDb();
  return db.getAllAsync<Goal>('SELECT id,name,target,saved,due_date,account_id FROM savings_goals WHERE deleted_at IS NULL ORDER BY created_at');
}

export async function addGoal(name: string, target: number, dueDate: string | null): Promise<void> {
  if (!name.trim() || target <= 0) throw new Error('Nombre y meta mayores a cero');
  const db = await getDb();
  const now = Date.now();
  await db.runAsync(
    'INSERT INTO savings_goals (id,name,target,saved,due_date,created_at,updated_at,deleted_at) VALUES (?,?,?,?,?,?,?,NULL)',
    [uid(), name.trim(), Math.round(target), 0, dueDate, now, now],
  );
}

/** Suma (o resta si es negativo) al ahorro apartado; nunca baja de 0. */
export async function contributeGoal(id: string, delta: number): Promise<void> {
  const db = await getDb();
  await db.runAsync('UPDATE savings_goals SET saved=MAX(0,saved+?), updated_at=? WHERE id=?', [Math.round(delta), Date.now(), id]);
}

export async function deleteGoal(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('UPDATE savings_goals SET deleted_at=?, updated_at=? WHERE id=?', [Date.now(), Date.now(), id]);
}

/** Cuenta (ej. "Ahorros") donde vive la plata de la meta. Con cuenta, aportar mueve plata real. */
export async function setGoalAccount(id: string, accountId: string | null): Promise<void> {
  const db = await getDb();
  await db.runAsync('UPDATE savings_goals SET account_id=?, updated_at=? WHERE id=?', [accountId, Date.now(), id]);
}

/**
 * Aporta (o retira) a una meta moviendo plata real entre `otherAccountId` y la cuenta de la meta.
 * Sin cuenta de meta, solo ajusta el apartado informativo. Devuelve true si movió plata.
 */
export async function contributeGoalReal(goalId: string, otherAccountId: string | null, amount: number, direction: 1 | -1): Promise<boolean> {
  const value = Math.round(amount);
  if (value <= 0) throw new Error('El monto debe ser mayor a cero');
  const db = await getDb();
  const g = await db.getFirstAsync<{ account_id: string | null }>('SELECT account_id FROM savings_goals WHERE id=? AND deleted_at IS NULL', [goalId]);
  const linked = !!g?.account_id && !!otherAccountId && g.account_id !== otherAccountId;
  if (linked) {
    if (direction === 1) await createTransfer(otherAccountId, g.account_id as string, value);
    else await createTransfer(g.account_id as string, otherAccountId, value);
  }
  await contributeGoal(goalId, direction * value);
  return linked;
}

export const goalView = (g: Goal, today: string = todayString()) => goalProgress({ target: g.target, saved: g.saved, dueDate: g.due_date }, today);

// ───────────── Flujo de caja proyectado ─────────────
/** Saldo de cuentas hoy + gastos fijos y cuotas pendientes en los próximos `days` días. */
export async function getCashflow(days: 30 | 60, today: string = todayString()): Promise<Cashflow> {
  const db = await getDb();
  const bal = await db.getFirstAsync<{ s: number | null }>('SELECT SUM(balance) s FROM accounts WHERE deleted_at IS NULL AND archived=0');
  const fixed = await db.getAllAsync<{ name: string; amount: number; day_of_month: number }>(
    'SELECT name,amount,day_of_month FROM recurring_expenses WHERE deleted_at IS NULL AND is_active=1',
  );
  const end = addDays(today, days);
  const inst = await db.getAllAsync<{ due_date: string; total: number; name: string }>(
    `SELECT i.due_date, i.total, d.name FROM debt_installments i JOIN debts d ON d.id=i.debt_id
     WHERE i.deleted_at IS NULL AND i.paid_at IS NULL AND d.deleted_at IS NULL AND i.due_date>=? AND i.due_date<=?`,
    [today, end],
  );
  const events: CashEvent[] = [];
  for (const f of fixed) {
    for (const d of monthlyOccurrences(f.day_of_month, today, days)) {
      // Si ya se registró hoy mismo automáticamente, el saldo actual ya lo refleja.
      events.push({ date: d, amount: -f.amount, label: f.name });
    }
  }
  for (const i of inst) events.push({ date: i.due_date, amount: -i.total, label: `Cuota ${i.name}` });
  const incomes = (await db.getAllAsync<{ name: string; amount: number; day_of_month: number }>(
    'SELECT name,amount,day_of_month FROM income_sources WHERE deleted_at IS NULL AND is_active=1',
  )) ?? [];
  for (const inc of incomes) {
    for (const d of monthlyOccurrences(inc.day_of_month, today, days)) events.push({ date: d, amount: inc.amount, label: inc.name });
  }
  return projectCashflow(bal?.s ?? 0, events, today, days);
}

// ───────────── Categorías propias ─────────────
export interface CatRow { id: string; name: string; kind: 'expense' | 'income'; is_system: number }

export async function listAllCategories(): Promise<CatRow[]> {
  const db = await getDb();
  return db.getAllAsync<CatRow>('SELECT id,name,kind,is_system FROM categories WHERE deleted_at IS NULL ORDER BY is_system DESC, name');
}

export async function addCategory(name: string, kind: 'expense' | 'income'): Promise<void> {
  const n = name.trim();
  if (!n) throw new Error('Pon un nombre');
  const db = await getDb();
  const dup = await db.getFirstAsync('SELECT 1 FROM categories WHERE deleted_at IS NULL AND lower(name)=lower(?)', [n]);
  if (dup) throw new Error('Ya existe una categoría con ese nombre');
  const now = Date.now();
  await db.withTransactionAsync(() => writeRow(db, 'categories', { id: uid(), name: n, parent_id: null, kind, icon: null, is_system: 0, created_at: now, updated_at: now, deleted_at: null }));
}

export async function renameCategory(id: string, name: string): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(() => patchRow(db, 'categories', id, { name: name.trim() }));
}

/** Borra una categoría propia: sus movimientos quedan sin categoría. */
export async function deleteCategory(id: string): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    const used = await db.getAllAsync<{ id: string }>('SELECT id FROM transactions WHERE category_id=? AND deleted_at IS NULL', [id]);
    for (const t of used) await patchRow(db, 'transactions', t.id, { category_id: null });
    await softDelete(db, 'categories', id);
  });
}

// ───────────── Presupuesto por mes con arrastre ─────────────
export interface MonthBudgetLine { categoryId: string; name: string; base: number; override: number | null; carry: number }

export async function getCarryoverEnabled(): Promise<boolean> {
  const db = await getDb();
  return (await db.getFirstAsync<{ value: string }>("SELECT value FROM settings WHERE key='budget_carryover'"))?.value === '1';
}

/** Presupuestos del mes: valor fijo, valor propio de ese mes (si lo hay) y sobrante heredado del mes anterior. */
export async function listMonthBudgets(month: string): Promise<MonthBudgetLine[]> {
  const db = await getDb();
  const base = await db.getAllAsync<{ category_id: string; name: string; amount: number }>(
    `SELECT b.category_id, c.name, b.amount FROM budgets b JOIN categories c ON c.id=b.category_id
     WHERE b.deleted_at IS NULL AND b.month IS NULL ORDER BY c.name`,
  );
  const over = await db.getAllAsync<{ category_id: string; amount: number }>(
    'SELECT category_id, amount FROM budgets WHERE deleted_at IS NULL AND month=?', [month],
  );
  const overMap = new Map(over.map((o) => [o.category_id, o.amount]));
  const carry = await budgetCarryover(month);
  return base.map((b) => ({
    categoryId: b.category_id, name: b.name, base: b.amount, override: overMap.get(b.category_id) ?? null, carry: carry.get(b.category_id) ?? 0,
  }));
}

/** Fija (o quita, con null/0) el presupuesto propio de un mes para una categoría. */
export async function setMonthBudget(categoryId: string, month: string, amount: number | null): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    const ex = await db.getFirstAsync<{ id: string }>(
      'SELECT id FROM budgets WHERE category_id=? AND month=? AND deleted_at IS NULL', [categoryId, month],
    );
    if (!amount || amount <= 0) { if (ex) await softDelete(db, 'budgets', ex.id); return; }
    if (ex) { await patchRow(db, 'budgets', ex.id, { amount }); return; }
    const now = Date.now();
    await writeRow(db, 'budgets', { id: uid(), category_id: categoryId, month, amount, alert_threshold: 0.8, created_at: now, updated_at: now, deleted_at: null });
  });
}

export async function setCarryoverEnabled(on: boolean): Promise<void> {
  const db = await getDb();
  await db.runAsync("INSERT OR REPLACE INTO settings (key,value,scope,updated_at) VALUES ('budget_carryover',?, 'user', ?)", [on ? '1' : '0', Date.now()]);
}