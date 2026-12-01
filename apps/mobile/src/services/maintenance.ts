import { getDb } from './db';
import { adjustAccount, getSetting, patchRow, setSetting } from './repo';
import { deleteTransaction, isTransferCategory } from './transactions';

/** Categorias que no cuentan como movimiento "suelto": deudas, transferencias y cobros. */
const SKIP_CATS = "('cat_deudas','cat_transferencia','cat_transferencia_in','cat_cobro')";
const PKG_OF = "(SELECT n.source_package FROM notifications_log n WHERE n.transaction_id=t.id AND n.outcome='imported' LIMIT 1)";
const UNASSIGNED_WHERE = `t.deleted_at IS NULL AND t.status='posted' AND t.account_id IS NULL AND t.debt_id IS NULL
  AND t.source='notification' AND COALESCE(t.category_id,'') NOT IN ${SKIP_CATS}`;
const DUP_WINDOW_MS = 10 * 60_000;
const TRASH_DAYS = 30;

// ───────────── Movimientos sin cuenta ─────────────
export interface UnassignedGroup { pkg: string | null; count: number; net: number }

export async function listUnassignedGroups(): Promise<UnassignedGroup[]> {
  const db = await getDb();
  return db.getAllAsync<UnassignedGroup>(
    `SELECT ${PKG_OF} AS pkg, COUNT(*) AS count,
            SUM(CASE WHEN t.type='income' THEN t.amount ELSE -t.amount END) AS net
       FROM transactions t WHERE ${UNASSIGNED_WHERE} GROUP BY pkg ORDER BY count DESC`,
  );
}

/**
 * Asigna a una cuenta los movimientos leidos que quedaron sin cuenta. `pkg` limita a una app (null = origen
 * desconocido; omitido = todos). Con `moveBalance` el saldo de la cuenta cambia por la suma de esos movimientos.
 */
export async function assignUnassigned(accountId: string, opts: { pkg?: string | null; moveBalance: boolean }): Promise<number> {
  const db = await getDb();
  let n = 0;
  await db.withTransactionAsync(async () => {
    const acc = await db.getFirstAsync('SELECT id FROM accounts WHERE id=? AND deleted_at IS NULL', [accountId]);
    if (!acc) throw new Error('La cuenta no existe');
    const rows = await db.getAllAsync<{ id: string; type: string; amount: number; pkg: string | null }>(
      `SELECT t.id, t.type, t.amount, ${PKG_OF} AS pkg FROM transactions t WHERE ${UNASSIGNED_WHERE}`,
    );
    let delta = 0;
    for (const r of rows) {
      if (opts.pkg !== undefined && r.pkg !== opts.pkg) continue;
      await patchRow(db, 'transactions', r.id, { account_id: accountId });
      delta += r.type === 'income' ? r.amount : -r.amount;
      n++;
    }
    if (opts.moveBalance && delta !== 0) await adjustAccount(db, accountId, delta);
  });
  return n;
}

// ───────────── Duplicados ─────────────
export interface DupPair {
  key: string; amount: number; type: 'expense' | 'income';
  a: { id: string; merchant: string | null; at: number; account: string | null };
  b: { id: string; merchant: string | null; at: number; account: string | null };
}

function readKeys(raw: string | null): string[] {
  try { const v = JSON.parse(raw ?? '[]'); return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []; } catch { return []; }
}

export async function findDuplicates(): Promise<DupPair[]> {
  const db = await getDb();
  const dismissed = new Set(readKeys(await getSetting('dup_dismissed')));
  const rows = await db.getAllAsync<{
    a_id: string; a_m: string | null; a_at: number; a_acc: string | null;
    b_id: string; b_m: string | null; b_at: number; b_acc: string | null; amount: number; type: 'expense' | 'income';
  }>(
    `SELECT a.id AS a_id, a.merchant AS a_m, a.occurred_at AS a_at, aa.name AS a_acc,
            b.id AS b_id, b.merchant AS b_m, b.occurred_at AS b_at, ba.name AS b_acc,
            a.amount AS amount, a.type AS type
       FROM transactions a
       JOIN transactions b ON a.id < b.id AND a.type=b.type AND a.amount=b.amount AND ABS(a.occurred_at-b.occurred_at) <= ?
       LEFT JOIN accounts aa ON aa.id=a.account_id
       LEFT JOIN accounts ba ON ba.id=b.account_id
      WHERE a.deleted_at IS NULL AND b.deleted_at IS NULL AND a.status='posted' AND b.status='posted'
        AND a.source='notification' AND b.source='notification' AND a.debt_id IS NULL AND b.debt_id IS NULL
        AND COALESCE(a.category_id,'') NOT IN ${SKIP_CATS} AND COALESCE(b.category_id,'') NOT IN ${SKIP_CATS}
      ORDER BY a.occurred_at DESC LIMIT 100`,
    [DUP_WINDOW_MS],
  );
  return rows
    .map((r) => ({
      key: `${r.a_id}|${r.b_id}`, amount: r.amount, type: r.type,
      a: { id: r.a_id, merchant: r.a_m, at: r.a_at, account: r.a_acc },
      b: { id: r.b_id, merchant: r.b_m, at: r.b_at, account: r.b_acc },
    }))
    .filter((p) => !dismissed.has(p.key));
}

export async function dismissDuplicate(key: string): Promise<void> {
  const keys = readKeys(await getSetting('dup_dismissed'));
  if (!keys.includes(key)) keys.push(key);
  await setSetting('dup_dismissed', JSON.stringify(keys.slice(-300)), 'device');
}

/** Borra un movimiento de un par duplicado revirtiendo su efecto en saldos. */
export const deleteDuplicate = (id: string) => deleteTransaction(id);

// ───────────── Papelera ─────────────
export interface TrashRow {
  id: string; merchant: string | null; amount: number; type: 'expense' | 'income';
  occurred_at: number; deleted_at: number; restorable: boolean;
}

export async function listTrash(): Promise<TrashRow[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{
    id: string; merchant: string | null; amount: number; type: 'expense' | 'income'; occurred_at: number; deleted_at: number;
    category_id: string | null; debt_id: string | null; debt_kind: string | null;
  }>(
    `SELECT t.id, t.merchant, t.amount, t.type, t.occurred_at, t.deleted_at, t.category_id, t.debt_id, d.kind AS debt_kind
       FROM transactions t LEFT JOIN debts d ON d.id=t.debt_id
      WHERE t.deleted_at IS NOT NULL AND t.deleted_at >= ? ORDER BY t.deleted_at DESC LIMIT 100`,
    [Date.now() - TRASH_DAYS * 86_400_000],
  );
  return rows.map((r) => ({
    id: r.id, merchant: r.merchant, amount: r.amount, type: r.type, occurred_at: r.occurred_at, deleted_at: r.deleted_at,
    restorable: !isTransferCategory(r.category_id) && (!r.debt_id || r.debt_kind === 'credit_card'),
  }));
}

/** Devuelve un movimiento de la papelera y reaplica su efecto en saldos (espejo de deleteTransaction). */
export async function restoreTransaction(id: string): Promise<boolean> {
  const db = await getDb();
  let ok = true;
  await db.withTransactionAsync(async () => {
    const tx = await db.getFirstAsync<{
      type: 'expense' | 'income'; amount: number; account_id: string | null; debt_id: string | null; status: string; category_id: string | null;
    }>('SELECT type, amount, account_id, debt_id, status, category_id FROM transactions WHERE id=? AND deleted_at IS NOT NULL', [id]);
    if (!tx || isTransferCategory(tx.category_id)) { ok = false; return; }
    let accountId = tx.account_id;
    if (accountId && !(await db.getFirstAsync('SELECT id FROM accounts WHERE id=? AND deleted_at IS NULL', [accountId]))) accountId = null;
    if (tx.status === 'posted') {
      if (tx.debt_id) {
        const debt = await db.getFirstAsync<{ kind: string; balance: number }>(
          'SELECT kind, balance FROM debts WHERE id=? AND deleted_at IS NULL', [tx.debt_id],
        );
        if (!debt || debt.kind !== 'credit_card') { ok = false; return; }
        if (tx.category_id === 'cat_deudas') {
          await patchRow(db, 'debts', tx.debt_id, { balance: Math.max(0, debt.balance - tx.amount) });
          if (accountId) await adjustAccount(db, accountId, -tx.amount);
        } else {
          await patchRow(db, 'debts', tx.debt_id, { balance: debt.balance + tx.amount });
        }
      } else if (accountId) {
        await adjustAccount(db, accountId, tx.type === 'expense' ? -tx.amount : tx.amount);
      }
    }
    await patchRow(db, 'transactions', id, { deleted_at: null, account_id: accountId });
  });
  return ok;
}

// ───────────── Contadores y bitacora ─────────────
export async function cleanupCounts(): Promise<{ unassigned: number; duplicates: number; trash: number }> {
  const db = await getDb();
  const unassigned = (await listUnassignedGroups()).reduce((s, g) => s + g.count, 0);
  const duplicates = (await findDuplicates()).length;
  const trash = (await db.getFirstAsync<{ n: number }>(
    'SELECT COUNT(*) AS n FROM transactions WHERE deleted_at IS NOT NULL AND deleted_at >= ?', [Date.now() - TRASH_DAYS * 86_400_000],
  ))?.n ?? 0;
  return { unassigned, duplicates, trash };
}

export interface LogRow { id: string; source_package: string; received_at: number; masked_text: string | null; outcome: string }

/** Ultimos avisos con su texto YA enmascarado y lo que se hizo con cada uno (para diagnostico). */
export async function recentNotificationLog(limit = 15): Promise<LogRow[]> {
  const db = await getDb();
  return db.getAllAsync<LogRow>(
    'SELECT id, source_package, received_at, masked_text, outcome FROM notifications_log ORDER BY received_at DESC LIMIT ?', [limit],
  );
}