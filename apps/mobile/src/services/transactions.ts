import { addMonthKey, categorize, monthKey, monthRange, type CategoryRule } from '@finzen/core';
import { getDb } from './db';
import { insertPlan, type PlanParams } from './debts';
import { adjustAccount, patchRow, softDelete, uid, writeRow, getOrCreateDefaultAccount, type Db } from './repo';
import { mentionsPerson } from '@finzen/core';

export type TxType = 'expense' | 'income';
export type PaymentMethod = 'cash' | 'debit' | 'credit' | 'bnpl' | 'unknown';
export type TxStatus = 'posted' | 'needs_review' | 'needs_installments';

export interface NewTx {
  type: TxType;
  amount: number;
  merchant: string | null;
  note?: string | null;
  categoryId: string | null;
  /** Cuenta que paga/recibe (débito, efectivo, ingreso). */
  accountId?: string | null;
  /** Tarjeta usada cuando paymentMethod = 'credit' (compra a 1 pago, saldo rotativo). */
  cardId?: string | null;
  occurredAt?: number;
  source?: 'manual' | 'notification' | 'ocr' | 'csv' | 'voice';
  paymentMethod?: PaymentMethod;
  status?: TxStatus;
  dedupeHash?: string | null;
}

export interface TxRow {
  id: string; type: TxType; amount: number; merchant: string | null; note: string | null;
  occurred_at: number; payment_method: PaymentMethod; status: TxStatus;
  category_id: string | null; category_name: string | null; account_id: string | null; debt_id: string | null;
}

function txRow(id: string, t: NewTx, debtId: string | null, now: number) {
  return {
    id, account_id: t.accountId ?? null, category_id: t.categoryId, debt_id: debtId,
    type: t.type, amount: Math.round(t.amount), merchant: t.merchant, note: t.note ?? null,
    occurred_at: t.occurredAt ?? now, source: t.source ?? 'manual',
    payment_method: t.paymentMethod ?? 'unknown', status: t.status ?? 'posted',
    dedupe_hash: t.dedupeHash ?? null, created_at: now, updated_at: now, deleted_at: null,
  };
}

/**
 * Registra una transacción y su efecto en saldos:
 *  - con cuenta (efectivo/débito/ingreso) → sube o baja el saldo de la cuenta
 *  - con tarjeta a 1 pago → sube el saldo rotativo de la tarjeta
 *  - pendiente de cuotas / sin cuenta → no toca saldos hasta resolverse
 */


/**
 * Registra una transacción y su efecto en saldos:
 *  - Si tiene cuenta (efectivo/débito/ingreso) → mueve el saldo de esa cuenta.
 *  - Si es tarjeta a 1 pago → sube el saldo rotativo de la tarjeta.
 *  - Si NO tiene cuenta → busca/crea la cuenta "Efectivo" y le aplica el movimiento.
 */
export async function createTransaction(t: NewTx): Promise<string> {
  const db = await getDb();
  if (t.amount <= 0) throw new Error('El monto debe ser mayor a cero');
  const id = uid();
  const now = Date.now();
  const status = t.status ?? 'posted';
  const useCard = t.paymentMethod === 'credit' && !!t.cardId && status === 'posted';

  await db.withTransactionAsync(async () => {
    let finalAccountId = t.accountId;

    // NUEVO: Si no es tarjeta y no tiene cuenta, usamos la cuenta por defecto
    if (!useCard && !finalAccountId && status === 'posted') {
      finalAccountId = await getOrCreateDefaultAccount(db);
    }

    // Escribimos la transacción (ahora con el accountId asegurado)
    await writeRow(db, 'transactions', txRow(id, { ...t, accountId: finalAccountId }, useCard ? t.cardId! : null, now));
    
    if (status !== 'posted') return;

    if (useCard) {
      const card = await db.getFirstAsync<{ balance: number }>('SELECT balance FROM debts WHERE id=?', [t.cardId!]);
      if (card) await patchRow(db, 'debts', t.cardId!, { balance: card.balance + Math.round(t.amount) });
    } else if (finalAccountId) {
      // Aquí aplicamos el movimiento a la cuenta por defecto o a la elegida
      await adjustAccount(db, finalAccountId, t.type === 'expense' ? -Math.round(t.amount) : Math.round(t.amount));
    }
  });
  return id;
}

// ... (imports y código anterior se mantienen igual) ...
// Busca donde termina createTransaction y pega esto justo debajo:

/**
 * Actualiza una transacción existente y ajusta los saldos.
 * Revierte el efecto de la transacción anterior y aplica el nuevo.
 */
export async function updateTransaction(id: string, t: NewTx): Promise<boolean> {
  const db = await getDb();
  if (t.amount <= 0) return false;
  let ok = true;
  
  await db.withTransactionAsync(async () => {
    const old = await db.getFirstAsync<{
      type: TxType; amount: number; account_id: string | null; debt_id: string | null; status: TxStatus; payment_method: PaymentMethod; category_id: string | null; occurred_at: number;
    }>('SELECT type, amount, account_id, debt_id, status, payment_method, category_id, occurred_at FROM transactions WHERE id=?', [id]);
    
    if (!old) { ok = false; return; }

    // Los abonos a tarjeta no se editan aqui: se eliminan y se vuelven a registrar.
    if (old.debt_id && old.category_id === 'cat_deudas') { ok = false; return; }
    if (isTransferCategory(old.category_id)) { ok = false; return; } // las transferencias no se editan: se borran y se vuelven a hacer

    // Si pertenece a un plan de cuotas (préstamo o BNPL), no permitir editar aquí
    const debt = old.debt_id 
      ? await db.getFirstAsync<{ kind: string }>('SELECT kind FROM debts WHERE id=?', [old.debt_id]) 
      : null;
      
    if (debt && debt.kind !== 'credit_card') { ok = false; return; }

    // 1. REVERTIR EL EFECTO ANTERIOR (si estaba 'posted')
    if (old.status === 'posted') {
      if (old.debt_id) { // Era tarjeta a 1 pago
        const card = await db.getFirstAsync<{ balance: number }>('SELECT balance FROM debts WHERE id=?', [old.debt_id]);
        if (card) await patchRow(db, 'debts', old.debt_id, { balance: Math.max(0, card.balance - old.amount) });
      } else if (old.account_id) {
        await adjustAccount(db, old.account_id, old.type === 'expense' ? old.amount : -old.amount);
      }
    }

    // 2. PREPARAR NUEVOS DATOS
    const useCard = t.paymentMethod === 'credit' && !!t.cardId;
    let finalAccountId = t.accountId;
    if (!useCard && !finalAccountId) {
      finalAccountId = await getOrCreateDefaultAccount(db);
    }

    // 3. ACTUALIZAR LA FILA EN LA BD
    await patchRow(db, 'transactions', id, {
      type: t.type,
      amount: Math.round(t.amount),
      merchant: t.merchant,
      category_id: t.categoryId,
      account_id: finalAccountId,
      debt_id: useCard ? t.cardId! : null,
      payment_method: t.paymentMethod ?? 'unknown',
      occurred_at: t.occurredAt ?? old.occurred_at,
      status: 'posted',
      updated_at: Date.now()
    });

    // 4. APLICAR EL NUEVO EFECTO
    if (useCard && t.cardId) {
      const card = await db.getFirstAsync<{ balance: number }>('SELECT balance FROM debts WHERE id=?', [t.cardId]);
      if (card) await patchRow(db, 'debts', t.cardId, { balance: card.balance + Math.round(t.amount) });
    } else if (finalAccountId) {
      await adjustAccount(db, finalAccountId, t.type === 'expense' ? -Math.round(t.amount) : Math.round(t.amount));
    }
  });

  return ok;
}

/** Compra a cuotas nueva (formulario manual): crea la transacción + el plan + el calendario. */
export async function createInstallmentPurchase(
  t: NewTx, plan: Omit<PlanParams, 'principal'>,
): Promise<{ txId: string; planId: string; monthlyPayment: number }> {
  const db = await getDb();
  const txId = uid();
  const now = Date.now();
  let out = { planId: '', monthlyPayment: 0 };
  await db.withTransactionAsync(async () => {
    const created = await insertPlan(db, { ...plan, principal: Math.round(t.amount) }, txId);
    out = { planId: created.id, monthlyPayment: created.monthlyPayment };
    await writeRow(db, 'transactions', txRow(txId, { ...t, status: 'posted' }, created.id, now));
  });
  return { txId, ...out };
}

/** Completa una compra detectada por notificación: "sí, fue a N cuotas". */
export async function resolvePendingWithPlan(txId: string, plan: Omit<PlanParams, 'principal'>): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    const tx = await db.getFirstAsync<{ amount: number }>('SELECT amount FROM transactions WHERE id=?', [txId]);
    if (!tx) return;
    const created = await insertPlan(db, { ...plan, principal: tx.amount }, txId);
    await patchRow(db, 'transactions', txId, { debt_id: created.id, status: 'posted' });
  });
}

/** "Fue a 1 pago con la tarjeta": suma al saldo rotativo. */
export async function resolvePendingSinglePayment(txId: string, cardId: string): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    const tx = await db.getFirstAsync<{ amount: number }>('SELECT amount FROM transactions WHERE id=?', [txId]);
    const card = await db.getFirstAsync<{ balance: number }>('SELECT balance FROM debts WHERE id=?', [cardId]);
    if (!tx || !card) return;
    await patchRow(db, 'debts', cardId, { balance: card.balance + tx.amount });
    await patchRow(db, 'transactions', txId, { debt_id: cardId, status: 'posted', payment_method: 'credit' });
  });
}

/** "No fue a crédito": se paga con una cuenta (débito). */
export async function resolvePendingWithAccount(txId: string, accountId: string): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    const tx = await db.getFirstAsync<{ amount: number }>('SELECT amount FROM transactions WHERE id=?', [txId]);
    if (!tx) return;
    await adjustAccount(db, accountId, -tx.amount);
    await patchRow(db, 'transactions', txId, { account_id: accountId, status: 'posted', payment_method: 'debit' });
  });
}

/**
 * Elimina una transacción revirtiendo su efecto. Devuelve false si pertenece a un plan de cuotas
 * (en ese caso se elimina la deuda desde su pantalla, para no dejar el calendario huérfano).
 */
export async function deleteTransaction(id: string): Promise<boolean> {
  const db = await getDb();
  let ok = true;
  await db.withTransactionAsync(async () => {
    const ids = [id];
    const head = await db.getFirstAsync<{ note: string | null; category_id: string | null }>(
      'SELECT note, category_id FROM transactions WHERE id=? AND deleted_at IS NULL', [id],
    );
    if (head && isTransferCategory(head.category_id)) {
      const peer = peerOf(head.note);
      if (peer) ids.push(peer); // una transferencia se borra completa: las dos mitades
    }
    for (const txId of ids) {
      const tx = await db.getFirstAsync<{
        type: TxType; amount: number; account_id: string | null; debt_id: string | null; status: TxStatus; category_id: string | null;
      }>('SELECT type,amount,account_id,debt_id,status,category_id FROM transactions WHERE id=? AND deleted_at IS NULL', [txId]);
      if (!tx) continue;
      const debt = tx.debt_id
        ? await db.getFirstAsync<{ kind: string; balance: number }>('SELECT kind,balance FROM debts WHERE id=?', [tx.debt_id])
        : null;
      if (debt && debt.kind !== 'credit_card') { ok = false; return; }

      if (tx.status === 'posted') {
        if (debt && tx.category_id === 'cat_deudas') {
          // Era un abono a la tarjeta: se devuelve la deuda y el dinero a la cuenta.
          await patchRow(db, 'debts', tx.debt_id!, { balance: debt.balance + tx.amount });
          if (tx.account_id) await adjustAccount(db, tx.account_id, tx.amount);
        } else if (debt) {
          await patchRow(db, 'debts', tx.debt_id!, { balance: Math.max(0, debt.balance - tx.amount) });
        } else if (tx.account_id) {
          await adjustAccount(db, tx.account_id, tx.type === 'expense' ? tx.amount : -tx.amount);
        }
      }
      await softDelete(db, 'transactions', txId);
    }
  });
  return ok;
}

// ───────────── Consultas ─────────────
const SELECT_TX = `
  SELECT t.id,t.type,t.amount,t.merchant,t.note,t.occurred_at,t.payment_method,t.status,
         t.category_id,c.name AS category_name,t.account_id,t.debt_id
    FROM transactions t LEFT JOIN categories c ON c.id = t.category_id
   WHERE t.deleted_at IS NULL`;

export async function listTransactions(opts: { limit?: number; month?: string } = {}): Promise<TxRow[]> {
  const db = await getDb();
  const args: (string | number)[] = [];
  let sql = SELECT_TX + " AND t.status <> 'needs_installments'";
  if (opts.month) {
    const { start, end } = monthRange(opts.month);
    sql += ' AND t.occurred_at >= ? AND t.occurred_at < ?';
    args.push(start, end);
  }
  sql += ' ORDER BY t.occurred_at DESC';
  if (opts.limit) { sql += ' LIMIT ?'; args.push(opts.limit); }
  return db.getAllAsync<TxRow>(sql, args);
}

export async function listPending(): Promise<TxRow[]> {
  const db = await getDb();
  return db.getAllAsync<TxRow>(SELECT_TX + " AND t.status='needs_installments' ORDER BY t.occurred_at DESC");
}

export async function getTransaction(id: string): Promise<TxRow | null> {
  const db = await getDb();
  return db.getFirstAsync<TxRow>(SELECT_TX + ' AND t.id=?', [id]);
}

export interface MonthTotals { income: number; expense: number; debtPayments: number }

/** Ingresos/gastos del mes (solo 'posted'). Los pagos de deuda van aparte para no contar dos veces. */
export async function monthTotals(month: string): Promise<MonthTotals> {
  const db = await getDb();
  const { start, end } = monthRange(month);
  const rows = await db.getAllAsync<{ type: TxType; cat: string | null; s: number }>(
    `SELECT type, category_id AS cat, SUM(amount) AS s FROM transactions
      WHERE deleted_at IS NULL AND status='posted' AND occurred_at >= ? AND occurred_at < ? GROUP BY type, category_id`,
    [start, end],
  );
  const out: MonthTotals = { income: 0, expense: 0, debtPayments: 0 };
  for (const r of rows) {
    if (r.cat === 'cat_transferencia' || r.cat === 'cat_transferencia_in' || r.cat === 'cat_cobro') continue; // entre tus propias cuentas: ni ingreso ni gasto
    if (r.type === 'income') out.income += r.s;
    else if (r.cat === 'cat_deudas') out.debtPayments += r.s;
    else out.expense += r.s;
  }
  return out;
}

export interface CategorySpend { categoryId: string; name: string; total: number }

/** Gasto del mes por categoría de primer nivel (las subcategorías suman en su padre). */
export async function spendingByCategory(month: string): Promise<CategorySpend[]> {
  const db = await getDb();
  const { start, end } = monthRange(month);
  return db.getAllAsync<CategorySpend>(
    `SELECT COALESCE(p.id, c.id, 'cat_otros') AS categoryId,
            COALESCE(p.name, c.name, 'Otros') AS name,
            SUM(t.amount) AS total
       FROM transactions t
       LEFT JOIN categories c ON c.id = t.category_id
       LEFT JOIN categories p ON p.id = c.parent_id
      WHERE t.deleted_at IS NULL AND t.status='posted' AND t.type='expense'
        AND COALESCE(t.category_id,'') NOT IN ('cat_deudas','cat_transferencia')
        AND t.occurred_at >= ? AND t.occurred_at < ?
      GROUP BY 1,2 ORDER BY total DESC`,
    [start, end],
  );
}

// ───────────── Categorías y reglas ─────────────
export interface Category { id: string; name: string; parent_id: string | null; kind: 'expense' | 'income' }

export async function listCategories(): Promise<Category[]> {
  const db = await getDb();
  return db.getAllAsync<Category>('SELECT id,name,parent_id,kind FROM categories WHERE deleted_at IS NULL AND id NOT IN (\'cat_transferencia\',\'cat_transferencia_in\',\'cat_cobro\') ORDER BY parent_id IS NOT NULL, name');
}

export interface RuleRow extends CategoryRule { id: string }

export async function listRules(): Promise<RuleRow[]> {
  const db = await getDb();
  return db.getAllAsync<RuleRow>(
    'SELECT id, pattern, match_type AS matchType, category_id AS categoryId, priority FROM categorization_rules WHERE deleted_at IS NULL ORDER BY priority DESC',
  );
}

export async function addRule(pattern: string, categoryId: string): Promise<void> {
  const db = await getDb();
  const now = Date.now();
  await db.withTransactionAsync(() =>
    writeRow(db, 'categorization_rules', {
      id: uid(), pattern: pattern.trim(), match_type: 'contains', category_id: categoryId, priority: 10,
      created_at: now, updated_at: now, deleted_at: null,
    }),
  );
}

export async function deleteRule(id: string): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(() => softDelete(db, 'categorization_rules', id));
}

/** Sugiere categoría: reglas del usuario → palabras clave predefinidas. */
export async function suggestCategory(text: string): Promise<string | null> {
  return categorize(text, await listRules());
}

// ───────────── Presupuestos ─────────────
export interface BudgetLine { categoryId: string; name: string; amount: number; spent: number; threshold: number }

/** Presupuestos del mes con lo gastado. Un presupuesto con month=NULL aplica a todos los meses. */
export async function listBudgetLines(month: string): Promise<BudgetLine[]> {
  const db = await getDb();
  const carry = await budgetCarryover(month);
  const budgets = await db.getAllAsync<{ category_id: string; name: string; amount: number; alert_threshold: number }>(
    `SELECT b.category_id, c.name, b.amount, b.alert_threshold FROM budgets b JOIN categories c ON c.id=b.category_id
      WHERE b.deleted_at IS NULL AND (b.month=? OR (b.month IS NULL AND NOT EXISTS (SELECT 1 FROM budgets x WHERE x.category_id=b.category_id AND x.month=? AND x.deleted_at IS NULL))) ORDER BY c.name`, [month, month],
  );
  const spend = new Map((await spendingByCategory(month)).map((s) => [s.categoryId, s.total]));
  return budgets.map((b) => ({
    categoryId: b.category_id, name: b.name, amount: b.amount + (carry.get(b.category_id) ?? 0), spent: spend.get(b.category_id) ?? 0, threshold: b.alert_threshold,
  }));
}

/** Crea o actualiza el presupuesto mensual recurrente de una categoría (0 = quitarlo). */
/** Sobrante del mes anterior por categoria (solo si el arrastre esta activo en Ajustes de presupuesto). */
export async function budgetCarryover(month: string): Promise<Map<string, number>> {
  const db = await getDb();
  const on = (await db.getFirstAsync<{ value: string }>("SELECT value FROM settings WHERE key='budget_carryover'"))?.value === '1';
  const out = new Map<string, number>();
  if (!on) return out;
  const prev = addMonthKey(month, -1);
  const rows = await db.getAllAsync<{ category_id: string; amount: number }>(
    `SELECT b.category_id, b.amount FROM budgets b WHERE b.deleted_at IS NULL AND (b.month=? OR (b.month IS NULL AND NOT EXISTS (SELECT 1 FROM budgets x WHERE x.category_id=b.category_id AND x.month=? AND x.deleted_at IS NULL)))`,
    [prev, prev],
  );
  const spend = new Map((await spendingByCategory(prev)).map((s) => [s.categoryId, s.total]));
  for (const r of rows) { const left = r.amount - (spend.get(r.category_id) ?? 0); if (left > 0) out.set(r.category_id, left); }
  return out;
}

export async function setBudget(categoryId: string, amount: number): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    const existing = await db.getFirstAsync<{ id: string }>(
      'SELECT id FROM budgets WHERE category_id=? AND month IS NULL AND deleted_at IS NULL', [categoryId],
    );
    if (existing && amount <= 0) return softDelete(db, 'budgets', existing.id);
    if (existing) return patchRow(db, 'budgets', existing.id, { amount });
    if (amount <= 0) return;
    const now = Date.now();
    await writeRow(db, 'budgets', {
      id: uid(), category_id: categoryId, month: null, amount, alert_threshold: 0.8,
      created_at: now, updated_at: now, deleted_at: null,
    });
  });
}

export async function budgetAmounts(): Promise<Map<string, number>> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ category_id: string; amount: number }>(
    'SELECT category_id, amount FROM budgets WHERE deleted_at IS NULL AND month IS NULL',
  );
  return new Map(rows.map((r) => [r.category_id, r.amount]));
}

// ───────────── Abonos a tarjeta de credito ─────────────
const GENERIC_TOKENS = new Set(['com', 'co', 'app', 'apps', 'android', 'mobile', 'mobileapp', 'production', 'prod', 'release']);

/** "com.nu.production" -> ["nu"]; "com.nequi.MobileApp" -> ["nequi"]. */
function appTokens(packageName: string): string[] {
  return packageName.toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length >= 2 && !GENERIC_TOKENS.has(t));
}

function nameMatches(tokens: string[], ...names: (string | null)[]): boolean {
  const words = names.filter((n): n is string => !!n).join(' ').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  return tokens.some((t) => words.includes(t));
}

/** Tarjetas activas cuyo proveedor o nombre coincide con la app (p. ej. app Nu -> tarjeta "Nu"). */
export async function findCardsForApp(packageName: string): Promise<{ id: string; name: string }[]> {
  const db = await getDb();
  const cards = await db.getAllAsync<{ id: string; name: string; provider: string | null }>(
    "SELECT id, name, provider FROM debts WHERE deleted_at IS NULL AND kind='credit_card' AND status='active'",
  );
  const tokens = appTokens(packageName);
  return cards.filter((c) => nameMatches(tokens, c.provider, c.name)).map((c) => ({ id: c.id, name: c.name }));
}

/** Cuenta cuyo nombre calza con la app (app Nu -> cuenta "Nu"). Si hay 0 o varias, null: no se adivina. */
export async function findAccountForApp(packageName: string): Promise<string | null> {
  const db = await getDb();
  const accs = await db.getAllAsync<{ id: string; name: string }>(
    'SELECT id, name FROM accounts WHERE deleted_at IS NULL AND archived=0',
  );
  const tokens = appTokens(packageName);
  const hits = accs.filter((a) => nameMatches(tokens, a.name));
  return hits.length === 1 ? hits[0]!.id : null;
}

export interface DebtPaymentInput {
  debtId: string;
  amount: number;
  /** Cuenta de donde sale el dinero (opcional). */
  accountId?: string | null;
  occurredAt?: number;
  source?: NewTx['source'];
  note?: string | null;
  dedupeHash?: string | null;
}

/**
 * Abono a una tarjeta de credito: baja su saldo y queda como movimiento de categoria "Deudas"
 * (monthTotals lo separa en debtPayments, asi no cuenta dos veces como gasto).
 * Si se indica una cuenta, el dinero tambien sale de esa cuenta.
 * Si el abono supera el saldo registrado, el saldo queda en 0 (igual que payCard).
 */
export async function registerDebtPayment(p: DebtPaymentInput): Promise<string> {
  const db = await getDb();
  const amount = Math.round(p.amount);
  if (amount <= 0) throw new Error('El monto debe ser mayor a cero');
  const id = uid();
  const now = Date.now();
  await db.withTransactionAsync(async () => {
    const card = await db.getFirstAsync<{ balance: number; name: string; kind: string }>(
      'SELECT balance, name, kind FROM debts WHERE id=? AND deleted_at IS NULL', [p.debtId],
    );
    if (!card) throw new Error('La deuda no existe');
    if (card.kind !== 'credit_card') throw new Error('Por ahora solo se pueden abonar tarjetas de credito aqui');
    await writeRow(db, 'transactions', {
      id, account_id: p.accountId ?? null, category_id: 'cat_deudas', debt_id: p.debtId,
      type: 'expense', amount, merchant: `Pago tarjeta · ${card.name}`, note: p.note ?? null,
      occurred_at: p.occurredAt ?? now, source: p.source ?? 'manual',
      payment_method: 'unknown', status: 'posted',
      dedupe_hash: p.dedupeHash ?? null, created_at: now, updated_at: now, deleted_at: null,
    });
    await patchRow(db, 'debts', p.debtId, { balance: Math.max(0, card.balance - amount) });
    if (p.accountId) await adjustAccount(db, p.accountId, -amount);
  });
  return id;
}

// ───────────── Transferencias entre tus propias cuentas ─────────────
/**
 * Una transferencia (Nu → Nequi) se guarda como DOS movimientos enlazados: una salida (tipo gasto) en la
 * cuenta de origen y una entrada (tipo ingreso) en la de destino, ambos en una categoría especial.
 * Así los saldos se mueven con la lógica de siempre, pero los reportes no los cuentan como ingreso ni gasto.
 * El enlace va en la nota ("par:<id del otro movimiento>"), sin tocar el esquema de la base.
 */
const TRANSFER_OUT = 'cat_transferencia';
const TRANSFER_IN = 'cat_transferencia_in';
const PAIR_WINDOW_MS = 10 * 60_000;
export const isTransferCategory = (id: string | null | undefined) => id === TRANSFER_OUT || id === TRANSFER_IN;
const pairNote = (peerId: string) => `Transferencia entre tus cuentas · par:${peerId}`;
const peerOf = (note: string | null | undefined) => /par:([A-Za-z0-9_-]+)/.exec(note ?? '')?.[1] ?? null;

async function markTransferLeg(db: Db, id: string, dir: 'out' | 'in', otherName: string, peerId: string) {
  await patchRow(db, 'transactions', id, {
    category_id: dir === 'out' ? TRANSFER_OUT : TRANSFER_IN,
    merchant: dir === 'out' ? `Transferencia a ${otherName}` : `Transferencia de ${otherName}`,
    note: pairNote(peerId),
  });
}

/**
 * Si el movimiento recién guardado es la otra mitad de una transferencia (mismo monto, sentido contrario,
 * otra cuenta tuya, menos de 10 min de diferencia, venido de una notificación), marca las dos como transferencia.
 * Con 0 o varias parejas posibles no hace nada: no se adivina. Dentro de una transacción abierta.
 */
export async function tryPairTransfer(
  db: Db, t: { id: string; type: TxType; amount: number; accountId: string; at: number; text: string; selfName: string | null },
): Promise<boolean> {
  const opposite = t.type === 'expense' ? 'income' : 'expense';
  const cands = await db.getAllAsync<{ id: string; account_id: string }>(
    `SELECT id, account_id FROM transactions
      WHERE deleted_at IS NULL AND status='posted' AND source='notification' AND type=? AND amount=?
        AND account_id IS NOT NULL AND account_id <> ? AND id <> ? AND debt_id IS NULL
        AND COALESCE(category_id,'') NOT IN ('cat_transferencia','cat_transferencia_in','cat_deudas')
        AND ABS(occurred_at - ?) <= ?`,
    [opposite, t.amount, t.accountId, t.id, t.at, PAIR_WINDOW_MS],
  );
  if (cands.length !== 1) return false;
  // Verificación de nombre: solo se empareja si el aviso de alguna de las dos mitades nombra a la propia persona
  // (Nu pone tu nombre enmascarado: "EDI***** JAV*****"). Sin tu nombre guardado no se empareja solo.
  if (!t.selfName) return false;
  const peerLog = await db.getFirstAsync<{ masked_text: string | null }>(
    'SELECT masked_text FROM notifications_log WHERE transaction_id=? AND masked_text IS NOT NULL ORDER BY received_at DESC LIMIT 1',
    [cands[0]!.id],
  );
  if (!mentionsPerson(t.text, t.selfName) && !mentionsPerson(peerLog?.masked_text ?? '', t.selfName)) return false;
  const peer = cands[0]!;
  const accs = await db.getAllAsync<{ id: string; name: string }>('SELECT id, name FROM accounts WHERE id IN (?, ?)', [t.accountId, peer.account_id]);
  const nameOf = (accountId: string) => accs.find((a) => a.id === accountId)?.name ?? 'otra cuenta';
  const outId = t.type === 'expense' ? t.id : peer.id;
  const inId = t.type === 'expense' ? peer.id : t.id;
  const outAcc = t.type === 'expense' ? t.accountId : peer.account_id;
  const inAcc = t.type === 'expense' ? peer.account_id : t.accountId;
  await markTransferLeg(db, outId, 'out', nameOf(inAcc), inId);
  await markTransferLeg(db, inId, 'in', nameOf(outAcc), outId);
  return true;
}

/** Transferencia manual entre dos cuentas tuyas. */
export async function createTransfer(fromId: string, toId: string, amount: number, occurredAt?: number): Promise<void> {
  const value = Math.round(amount);
  if (value <= 0) throw new Error('El monto debe ser mayor a cero');
  if (fromId === toId) throw new Error('Elige dos cuentas distintas');
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    const accs = await db.getAllAsync<{ id: string; name: string }>(
      'SELECT id, name FROM accounts WHERE id IN (?, ?) AND deleted_at IS NULL', [fromId, toId],
    );
    const from = accs.find((a) => a.id === fromId);
    const to = accs.find((a) => a.id === toId);
    if (!from || !to) throw new Error('No se encontró una de las cuentas');
    const at = occurredAt ?? Date.now();
    const now = Date.now();
    const outId = uid();
    const inId = uid();
    const leg = (id: string, accountId: string, type: 'expense' | 'income', catId: string, merchant: string, peerId: string) => ({
      id, account_id: accountId, category_id: catId, debt_id: null, type, amount: value, merchant, note: pairNote(peerId),
      occurred_at: at, source: 'manual', payment_method: 'unknown', status: 'posted', dedupe_hash: null,
      created_at: now, updated_at: now, deleted_at: null,
    });
    await writeRow(db, 'transactions', leg(outId, from.id, 'expense', TRANSFER_OUT, `Transferencia a ${to.name}`, inId));
    await writeRow(db, 'transactions', leg(inId, to.id, 'income', TRANSFER_IN, `Transferencia de ${from.name}`, outId));
    await adjustAccount(db, from.id, -value);
    await adjustAccount(db, to.id, value);
  });
}

export { addMonthKey, monthKey };
