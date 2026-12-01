import { beforeEach, describe, expect, it, vi } from 'vitest';
const TEST_SOURCES = [
  { id: 'nequi', label: 'Nequi', kind: 'wallet', packagePattern: '^com\\.nequi\\.' },
  { id: 'nu', label: 'Nu', kind: 'bank', packagePattern: '^com\\.nu\\.' },
  { id: 'addi', label: 'Addi', kind: 'bnpl', packagePattern: '^com\\.addi\\.' },
];
import { runMigrations, seedCategoriesSql } from '@finzen/db';

/**
 * Pruebas de integración de los flujos de dinero, ejecutando los servicios REALES de la app
 * contra SQLite real (node:sqlite) en vez de expo-sqlite. Solo se sustituyen getDb y expo-crypto.
 */
const holder = vi.hoisted(() => ({ db: null as any }));
vi.mock('./db', () => ({ getDb: async () => holder.db }));
let counter = 0;
vi.mock('expo-crypto', () => ({ randomUUID: () => `id-${++counter}` }));

const { DatabaseSync } = (process as any).getBuiltinModule('node:sqlite');

async function freshDb() {
  const raw = new DatabaseSync(':memory:');
  raw.exec('PRAGMA foreign_keys = ON');
  const adapter = {
    runAsync: async (sql: string, p: any[] = []) => { raw.prepare(sql).run(...p); },
    getAllAsync: async (sql: string, p: any[] = []) => raw.prepare(sql).all(...p),
    getFirstAsync: async (sql: string, p: any[] = []) => raw.prepare(sql).get(...p) ?? null,
    execAsync: async (sql: string) => { raw.exec(sql); },
    withTransactionAsync: async (fn: () => Promise<unknown>) => {
      raw.exec('BEGIN');
      try { await fn(); raw.exec('COMMIT'); } catch (e) { raw.exec('ROLLBACK'); throw e; }
    },
  };
  await runMigrations({
    exec: async (s) => raw.exec(s),
    getUserVersion: async () => raw.prepare('PRAGMA user_version').get().user_version,
    setUserVersion: async (v) => raw.exec(`PRAGMA user_version = ${v}`),
  });
  raw.exec(seedCategoriesSql(1));
  for (const s of TEST_SOURCES) {
    raw.prepare('INSERT INTO notification_sources (id,label,kind,package_pattern,enabled,user_added) VALUES (?,?,?,?,1,0)')
      .run(s.id, s.label, s.kind, s.packagePattern);
  }
  return adapter;
}

import { cardSummary, createDebt, deleteDebt, getDebt, getInstallments, listPlansOf, payCard, payInstallment } from './debts';
import { ingestNotification } from './notifications';
import { listRecentAuto, undoAuto } from './autoLog';
import { isDemoLoaded, loadDemo, removeDemo } from './demo';
import { forNative, getSenderRules, normalizeSender, resetSenderRules, saveSenderRules } from './senderRules';
import { decreaseDebt, increaseDebt, listAdjustments, payDebtCapital, setCreditLimit, assignExpenseToDebt } from './debtAdjust';
import { addReceivable, deleteReceivable, inDays, listReceivables, registerReceivablePayment, summarizeReceivables, applyPaymentSuggestion, dismissSuggestion, findPaymentSuggestions } from './receivables';
import { addAccount, getNetWorth, listAccounts, setSetting } from './repo';
import {
  createInstallmentPurchase, createTransaction, createTransfer, deleteTransaction, listPending, monthTotals,
  resolvePendingWithPlan, spendingByCategory,
} from './transactions';
import { monthKey } from '@finzen/core';

const FIRST_DUE = '2026-11-15';

async function setup() {
  await addAccount({ name: 'Bancolombia ahorros', kind: 'savings', balance: 1_000_000, currency: 'COP' });
  const accountId = (await listAccounts())[0]!.id;
  const cardId = await createDebt({
    name: 'Nu', kind: 'credit_card', balance: 0, monthlyPayment: 0, annualRatePct: 28, dueDay: 25, cutDay: 10, creditLimit: 2_000_000,
  });
  return { accountId, cardId };
}

beforeEach(async () => { holder.db = await freshDb(); });

describe('tarjeta de crédito', () => {
  it('compra a 1 pago suma al saldo de la tarjeta y reduce el cupo', async () => {
    const { cardId } = await setup();
    await createTransaction({ type: 'expense', amount: 150_000, merchant: 'Rappi', categoryId: 'cat_comida_domicilio', paymentMethod: 'credit', cardId });
    const card = (await getDebt(cardId))!;
    expect(card.balance).toBe(150_000);
    const s = await cardSummary(card);
    expect(s.used).toBe(150_000);
    expect(s.available).toBe(1_850_000);
  });

  it('compra a cuotas crea un plan hijo; el saldo rotativo no cambia pero el cupo sí', async () => {
    const { cardId } = await setup();
    const r = await createInstallmentPurchase(
      { type: 'expense', amount: 600_000, merchant: 'Alkosto', categoryId: 'cat_compras', paymentMethod: 'credit' },
      { name: 'Alkosto', provider: 'Nu', parentDebtId: cardId, installments: 6, mode: { kind: 'ea', eaPct: 28 }, firstDueDate: FIRST_DUE },
    );
    const plans = await listPlansOf(cardId);
    expect(plans).toHaveLength(1);
    expect(plans[0]!.id).toBe(r.planId);
    expect(plans[0]!.parent_debt_id).toBe(cardId);
    expect((await getInstallments(r.planId))).toHaveLength(6);

    const card = (await getDebt(cardId))!;
    expect(card.balance).toBe(0);
    expect((await cardSummary(card)).used).toBe(600_000);
    // El patrimonio cuenta el plan una sola vez (no se duplica con la tarjeta)
    expect((await getNetWorth()).liabilities).toBe(600_000);
  });

  it('pagar una cuota baja el saldo del plan, descuenta de la cuenta y registra el pago', async () => {
    const { cardId, accountId } = await setup();
    const r = await createInstallmentPurchase(
      { type: 'expense', amount: 300_000, merchant: 'Falabella', categoryId: 'cat_compras', paymentMethod: 'credit' },
      { name: 'Falabella', provider: null, parentDebtId: cardId, installments: 3, mode: { kind: 'zero', feePerInstallment: 0 }, firstDueDate: FIRST_DUE },
    );
    const insts = await getInstallments(r.planId);
    await payInstallment(insts[0]!.id, accountId);

    expect((await getDebt(r.planId))!.balance).toBe(300_000 - insts[0]!.principal);
    expect((await listAccounts())[0]!.balance).toBe(1_000_000 - insts[0]!.total);

    // Pagar de nuevo la misma cuota no hace nada (idempotente)
    await payInstallment(insts[0]!.id, accountId);
    expect((await listAccounts())[0]!.balance).toBe(1_000_000 - insts[0]!.total);

    await payInstallment(insts[1]!.id, accountId);
    await payInstallment(insts[2]!.id, accountId);
    const plan = (await getDebt(r.planId))!;
    expect(plan.balance).toBe(0);
    expect(plan.status).toBe('paid');
  });

  it('pagar la tarjeta reduce el saldo rotativo y no baja de 0', async () => {
    const { cardId, accountId } = await setup();
    await createTransaction({ type: 'expense', amount: 100_000, merchant: 'X', categoryId: 'cat_otros', paymentMethod: 'credit', cardId });
    await payCard(cardId, 250_000, accountId);
    expect((await getDebt(cardId))!.balance).toBe(0);
  });

  it('eliminar una compra a 1 pago revierte el saldo; una de cuotas no se deja eliminar suelta', async () => {
    const { cardId } = await setup();
    const single = await createTransaction({ type: 'expense', amount: 80_000, merchant: 'X', categoryId: 'cat_otros', paymentMethod: 'credit', cardId });
    expect(await deleteTransaction(single)).toBe(true);
    expect((await getDebt(cardId))!.balance).toBe(0);

    const plan = await createInstallmentPurchase(
      { type: 'expense', amount: 90_000, merchant: 'Y', categoryId: 'cat_otros', paymentMethod: 'credit' },
      { name: 'Y', provider: null, parentDebtId: cardId, installments: 3, mode: { kind: 'zero', feePerInstallment: 0 }, firstDueDate: FIRST_DUE },
    );
    expect(await deleteTransaction(plan.txId)).toBe(false);
    await deleteDebt(cardId); // borra la tarjeta y sus planes
    expect(await listPlansOf(cardId)).toHaveLength(0);
  });
});

describe('cuentas y reportes', () => {
  it('gasto/ingreso con cuenta ajustan el saldo; eliminar lo revierte', async () => {
    const { accountId } = await setup();
    const g = await createTransaction({ type: 'expense', amount: 40_000, merchant: 'D1', categoryId: 'cat_comida_mercado', accountId, paymentMethod: 'debit' });
    await createTransaction({ type: 'income', amount: 500_000, merchant: 'Salario', categoryId: 'cat_ingreso_salario', accountId });
    expect((await listAccounts())[0]!.balance).toBe(1_460_000);
    await deleteTransaction(g);
    expect((await listAccounts())[0]!.balance).toBe(1_500_000);
  });

  it('los pagos de deuda no cuentan como gasto ni en la dona; subcategorías suman en su padre', async () => {
    const { cardId, accountId } = await setup();
    await createTransaction({ type: 'expense', amount: 30_000, merchant: 'Rappi', categoryId: 'cat_comida_domicilio', accountId });
    await createTransaction({ type: 'expense', amount: 20_000, merchant: 'Mercado', categoryId: 'cat_comida_mercado', accountId });
    await createTransaction({ type: 'expense', amount: 100_000, merchant: 'X', categoryId: 'cat_otros', paymentMethod: 'credit', cardId });
    await payCard(cardId, 100_000, accountId);

    const m = monthKey();
    const totals = await monthTotals(m);
    expect(totals.expense).toBe(150_000);
    expect(totals.debtPayments).toBe(100_000);

    const spend = await spendingByCategory(m);
    expect(spend.find((s) => s.categoryId === 'cat_comida')!.total).toBe(50_000);
    expect(spend.some((s) => s.categoryId === 'cat_deudas')).toBe(false);
  });
});

describe('notificaciones → compra pendiente → cuotas', () => {
  const nu = { packageName: 'com.nu.production', text: 'Compra aprobada de $240.000 en ALKOSTO en 6 cuotas con tu tarjeta de crédito' };

  it('flujo completo con la tarjeta Nu', async () => {
    const { cardId } = await setup();
    expect(await ingestNotification({ ...nu, receivedAt: 1_760_000_000_000 })).toBe('imported');

    const pending = await listPending();
    expect(pending).toHaveLength(1);
    expect(pending[0]).toMatchObject({ amount: 240_000, merchant: 'ALKOSTO', status: 'needs_installments' });
    expect(pending[0]!.note).toContain('6 cuotas');
    // Pendiente: todavía no mueve la tarjeta ni el patrimonio
    expect((await getDebt(cardId))!.balance).toBe(0);
    expect((await getNetWorth()).liabilities).toBe(0);

    await resolvePendingWithPlan(pending[0]!.id, {
      name: 'ALKOSTO', provider: 'Nu', parentDebtId: cardId, installments: 6, mode: { kind: 'ea', eaPct: 28 }, firstDueDate: FIRST_DUE,
    });
    expect(await listPending()).toHaveLength(0);
    expect((await listPlansOf(cardId))[0]!.installments_total).toBe(6);
    expect((await getNetWorth()).liabilities).toBe(240_000);
  });

  it('la misma notificación dos veces no duplica la transacción', async () => {
    await setup();
    await ingestNotification({ ...nu, receivedAt: 1_760_000_000_000 });
    expect(await ingestNotification({ ...nu, receivedAt: 1_760_000_005_000 })).toBe('duplicate');
    expect(await listPending()).toHaveLength(1);
  });

  it('OTP y apps ajenas se descartan sin guardar nada', async () => {
    await setup();
    expect(await ingestNotification({ packageName: 'com.nequi.MobileApp', text: 'Tu código de verificación es 482913', receivedAt: Date.now() })).toBe('discarded_otp');
    expect(await ingestNotification({ packageName: 'com.whatsapp', text: 'Compraste $5.000', receivedAt: Date.now() })).toBe('discarded_not_whitelisted');
    const rows = holder.db as any;
    expect((await rows.getAllAsync('SELECT * FROM transactions'))).toHaveLength(0);
    const log = await rows.getAllAsync('SELECT masked_text, outcome FROM notifications_log');
    expect(log).toEqual([{ masked_text: null, outcome: 'discarded_otp' }]);
  });

  it('un gasto de Nequi se asocia a la cuenta llamada Nequi y baja su saldo', async () => {
    await addAccount({ name: 'Nequi', kind: 'wallet', balance: 100_000, currency: 'COP' });
    await ingestNotification({ packageName: 'com.nequi.MobileApp', text: 'Pagaste $18.500 en Tienda D1 con tu cuenta', receivedAt: 5 });
    expect((await listAccounts())[0]!.balance).toBe(81_500);
  });
});

describe('seguridad de la lectura de notificaciones', () => {
  const nequi = (pkg: string, text = 'Pagaste $9.000 en Tienda X con tu cuenta') => ({ packageName: pkg, text, receivedAt: Date.now() });

  it('una app impostora con nombre parecido (com.evil.nequi) se ignora tras anclar el paquete real', async () => {
    await setup();
    await holder.db.runAsync("UPDATE notification_sources SET package_pattern='nequi' WHERE id='nequi'"); // patrón laxo: aquí se prueba el anclaje
    expect(await ingestNotification(nequi('com.nequi.MobileApp'))).toBe('imported');
    const spoof = await ingestNotification({ ...nequi('com.evil.nequi', 'Pagaste $77.000 en Estafa SAS con tu cuenta'), receivedAt: Date.now() + 120_000 });
    expect(spoof).toBe('discarded_not_whitelisted');
    const db = holder.db as any;
    expect((await db.getAllAsync("SELECT * FROM transactions WHERE merchant LIKE '%Estafa%'"))).toHaveLength(0);
    const log = await db.getAllAsync("SELECT source_package, masked_text FROM notifications_log WHERE source_package='com.evil.nequi'");
    expect(log).toEqual([{ source_package: 'com.evil.nequi', masked_text: null }]); // queda constancia SIN texto
  });

  it('el paquete anclado sigue funcionando', async () => {
    await setup();
    await ingestNotification(nequi('com.nequi.MobileApp'));
    expect(await ingestNotification({ ...nequi('com.nequi.MobileApp', 'Pagaste $1.500 en Otra Tienda con tu cuenta'), receivedAt: Date.now() + 120_000 })).toBe('imported');
  });

  it('la bitácora se poda: nada de más de 30 días', async () => {
    await setup();
    const db = holder.db as any;
    const old = Date.now() - 40 * 86_400_000;
    await db.runAsync("INSERT INTO notifications_log (id,source_package,received_at,masked_text,outcome) VALUES ('old1','com.x',?,'viejo','imported')", [old]);
    await ingestNotification(nequi('com.nequi.MobileApp'));
    expect(await db.getAllAsync("SELECT id FROM notifications_log WHERE id='old1'")).toHaveLength(0);
  });
});


describe('pago de tarjeta por notificación', () => {
  const pago = { packageName: 'com.nu.production', text: '¡Bravo! Pagaste tu tarjeta de crédito Nu Recibimos tu pago por $50.000. En un rato podrás verlo en tu app.' };
  const t0 = Math.floor(Date.now() / 60_000) * 60_000;

  async function conNu() {
    const { cardId } = await setup();
    await createTransaction({ type: 'expense', amount: 200_000, merchant: 'X', categoryId: 'cat_otros', paymentMethod: 'credit', cardId });
    await addAccount({ name: 'Nu', kind: 'savings', balance: 500_000, currency: 'COP' });
    const nuId = (await listAccounts()).find((a) => a.name === 'Nu')!.id;
    return { cardId, nuId };
  }

  it('abona a la tarjeta Nu y descuenta de la cuenta Nu', async () => {
    const { cardId, nuId } = await conNu();
    expect(await ingestNotification({ ...pago, receivedAt: t0 })).toBe('imported');
    expect((await getDebt(cardId))!.balance).toBe(150_000);
    expect((await listAccounts()).find((a) => a.id === nuId)!.balance).toBe(450_000);
    expect((await monthTotals(monthKey())).debtPayments).toBe(50_000);
  });

  it('la misma notificación dos veces no abona dos veces', async () => {
    const { cardId } = await conNu();
    await ingestNotification({ ...pago, receivedAt: t0 });
    expect(await ingestNotification({ ...pago, receivedAt: t0 + 5_000 })).toBe('duplicate');
    expect((await getDebt(cardId))!.balance).toBe(150_000);
  });

  it('borrar el abono devuelve la deuda y la plata a la cuenta', async () => {
    const { cardId, nuId } = await conNu();
    await ingestNotification({ ...pago, receivedAt: t0 });
    const db = holder.db as any;
    const [row] = await db.getAllAsync("SELECT id FROM transactions WHERE category_id='cat_deudas'");
    expect(await deleteTransaction(row.id)).toBe(true);
    expect((await getDebt(cardId))!.balance).toBe(200_000);
    expect((await listAccounts()).find((a) => a.id === nuId)!.balance).toBe(500_000);
  });

  it('sin una tarjeta que calce no se adivina: queda en Borradores', async () => {
    await addAccount({ name: 'Nu', kind: 'savings', balance: 500_000, currency: 'COP' });
    expect(await ingestNotification({ ...pago, receivedAt: t0 })).toBe('discarded_unparsed');
    const db = holder.db as any;
    expect(await db.getAllAsync('SELECT id FROM transactions')).toHaveLength(0);
    const log = await db.getAllAsync("SELECT outcome, masked_text FROM notifications_log WHERE outcome='discarded_unparsed'");
    expect(log).toHaveLength(1);
    expect(log[0].masked_text).toContain('Recibimos tu pago');
  });
});

describe('pago de cuota por notificación', () => {
  const t0 = Math.floor(Date.now() / 60_000) * 60_000;
  const money = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const plan = (name: string) => createInstallmentPurchase(
    { type: 'expense', amount: 300_000, merchant: name, categoryId: 'cat_compras', paymentMethod: 'bnpl' },
    { name, provider: 'Addi', parentDebtId: null, installments: 3, mode: { kind: 'zero', feePerInstallment: 0 }, firstDueDate: FIRST_DUE },
  );

  it('marca la cuota como pagada, baja el saldo del plan y no se duplica', async () => {
    await setup();
    const r = await plan('Falabella');
    const insts = await getInstallments(r.planId);
    const n = { packageName: 'com.addi.app', text: `Pagaste tu cuota de $${money(insts[0]!.total)} en Addi`, receivedAt: t0 };
    expect(await ingestNotification(n)).toBe('imported');
    expect((await getInstallments(r.planId))[0]!.paid_at).not.toBeNull();
    expect((await getDebt(r.planId))!.balance).toBe(300_000 - insts[0]!.principal);
    expect(await ingestNotification({ ...n, receivedAt: t0 + 5_000 })).toBe('duplicate');
  });

  it('con dos cuotas del mismo valor no adivina: va a Borradores', async () => {
    await setup();
    const a = await plan('A');
    await plan('B');
    const total = (await getInstallments(a.planId))[0]!.total;
    const out = await ingestNotification({ packageName: 'com.addi.app', text: `Pagaste tu cuota de $${money(total)} en Addi`, receivedAt: t0 });
    expect(out).toBe('discarded_unparsed');
  });
});

describe('transferencias entre mis cuentas', () => {
  const t0 = Date.now();
  const nuTxt = (n: string) => ({ packageName: 'com.nu.production', text: `Enviaste $${n} Le enviaste a EDI***** JAV***** GON******* VEL***** en su cuenta` });
  const nequiTxt = (n: string) => ({ packageName: 'com.nequi.MobileApp', text: `Te enviaron plata por Bre-B Te enviaron $${n}. Entra a tu app y revisa tu saldo.` });
  const byName = async (name: string) => (await listAccounts()).find((a) => a.name === name)!;
  async function dosCuentas() {
    await setSetting('owner_name', 'Edison Javier Gonzalez Velosa', 'device');
    await addAccount({ name: 'Nu', kind: 'savings', balance: 500_000, currency: 'COP' });
    await addAccount({ name: 'Nequi', kind: 'wallet', balance: 100_000, currency: 'COP' });
  }

  it('Nu → Nequi: se empareja, mueve los saldos y no cuenta como ingreso ni gasto', async () => {
    await dosCuentas();
    expect(await ingestNotification({ ...nuTxt('50.000'), receivedAt: t0 })).toBe('imported');
    expect(await ingestNotification({ ...nequiTxt('50.000'), receivedAt: t0 + 20_000 })).toBe('imported');
    expect((await byName('Nu')).balance).toBe(450_000);
    expect((await byName('Nequi')).balance).toBe(150_000);
    const m = await monthTotals(monthKey());
    expect(m.income).toBe(0);
    expect(m.expense).toBe(0);
    expect(await spendingByCategory(monthKey())).toHaveLength(0);
  });

  it('con montos distintos no se emparejan', async () => {
    await dosCuentas();
    await ingestNotification({ ...nuTxt('50.000'), receivedAt: t0 });
    await ingestNotification({ ...nequiTxt('40.000'), receivedAt: t0 + 20_000 });
    const m = await monthTotals(monthKey());
    expect(m.expense).toBe(50_000);
    expect(m.income).toBe(40_000);
  });

  it('transferencia manual: mueve los saldos y borrar una mitad borra las dos', async () => {
    await dosCuentas();
    await createTransfer((await byName('Nu')).id, (await byName('Nequi')).id, 30_000);
    expect((await byName('Nu')).balance).toBe(470_000);
    expect((await byName('Nequi')).balance).toBe(130_000);
    const db = holder.db as any;
    const [leg] = await db.getAllAsync("SELECT id FROM transactions WHERE category_id='cat_transferencia'");
    expect(await deleteTransaction(leg.id)).toBe(true);
    expect((await byName('Nu')).balance).toBe(500_000);
    expect((await byName('Nequi')).balance).toBe(100_000);
    expect(await db.getAllAsync('SELECT id FROM transactions WHERE deleted_at IS NULL')).toHaveLength(0);
  });
});

describe('verificación de nombre en transferencias', () => {
  const t0 = Date.now();
  const nequiIn = (n: string) => ({ packageName: 'com.nequi.MobileApp', text: `Te enviaron plata por Bre-B Te enviaron $${n}. Entra a tu app y revisa tu saldo.` });
  const nuOut = (n: string, who: string) => ({ packageName: 'com.nu.production', text: `Enviaste $${n} Le enviaste a ${who} en su cuenta` });
  async function cuentas() {
    await addAccount({ name: 'Nu', kind: 'savings', balance: 500_000, currency: 'COP' });
    await addAccount({ name: 'Nequi', kind: 'wallet', balance: 100_000, currency: 'COP' });
  }

  it('un amigo te envía y tú envías lo mismo a otra persona: NO es una transferencia', async () => {
    await cuentas();
    await setSetting('owner_name', 'Edison Javier Gonzalez Velosa', 'device');
    await ingestNotification({ ...nequiIn('30.000'), receivedAt: t0 });
    await ingestNotification({ ...nuOut('30.000', 'MAR***** CAM***** LOP***** RUI*****'), receivedAt: t0 + 60_000 });
    const m = await monthTotals(monthKey());
    expect(m.income).toBe(30_000);
    expect(m.expense).toBe(30_000);
  });

  it('sin nombre guardado no se empareja solo', async () => {
    await cuentas();
    await ingestNotification({ ...nuOut('50.000', 'EDI***** JAV***** GON******* VEL*****'), receivedAt: t0 });
    await ingestNotification({ ...nequiIn('50.000'), receivedAt: t0 + 20_000 });
    const m = await monthTotals(monthKey());
    expect(m.income).toBe(50_000);
    expect(m.expense).toBe(50_000);
  });
});

describe('nombre corto de Nequi', () => {
  const t0 = Date.now();
  it('"EDISON GONZALEZ te envió 50.000" verifica la transferencia desde Nu', async () => {
    await addAccount({ name: 'Nu', kind: 'savings', balance: 500_000, currency: 'COP' });
    await addAccount({ name: 'Nequi', kind: 'wallet', balance: 100_000, currency: 'COP' });
    await setSetting('owner_name', 'Edison Javier Gonzalez Velosa; Edison Gonzalez', 'device');
    await ingestNotification({ packageName: 'com.nu.production', text: 'Enviaste $50.000 Le enviaste a TUC***** CUE***** en su cuenta', receivedAt: t0 });
    await ingestNotification({ packageName: 'com.nequi.MobileApp', text: 'EDISON GONZALEZ te envió 50.000, ¡lo mejor!', receivedAt: t0 + 30_000 });
    const m = await monthTotals(monthKey());
    expect(m.income).toBe(0);
    expect(m.expense).toBe(0);
  });
});

describe('cuentas por cobrar', () => {
  it('suman al patrimonio, los pagos parciales las reducen y el pago completo las cierra', async () => {
    await addAccount({ name: 'Nu', kind: 'savings', balance: 100_000, currency: 'COP' });
    const id = await addReceivable({ debtor: 'Camilo', amount: 80_000, dueDate: inDays(7), note: 'almuerzo' });
    expect((await getNetWorth()).assets).toBe(180_000);
    expect(await registerReceivablePayment(id, 30_000)).toBe(30_000);
    expect((await getNetWorth()).assets).toBe(150_000);
    expect(await registerReceivablePayment(id)).toBe(50_000);
    expect((await getNetWorth()).assets).toBe(100_000);
    await expect(registerReceivablePayment(id, 1)).rejects.toThrow();
  });

  it('un pago mayor a lo que falta se limita al saldo', async () => {
    const id = await addReceivable({ debtor: 'Ana', amount: 20_000, dueDate: null, note: null });
    expect(await registerReceivablePayment(id, 50_000)).toBe(20_000);
  });

  it('el resumen cuenta total, personas y vencidas', async () => {
    await addReceivable({ debtor: 'Ana', amount: 20_000, dueDate: inDays(-3), note: null });
    await addReceivable({ debtor: 'ana ', amount: 10_000, dueDate: null, note: null });
    await addReceivable({ debtor: 'Beto', amount: 5_000, dueDate: inDays(10), note: null });
    expect(summarizeReceivables(await listReceivables())).toEqual({ total: 35_000, people: 2, overdue: 1 });
  });

  it('eliminar saca el cobro del patrimonio', async () => {
    const id = await addReceivable({ debtor: 'Ana', amount: 20_000, dueDate: null, note: null });
    expect((await getNetWorth()).assets).toBe(20_000);
    await deleteReceivable(id);
    expect((await getNetWorth()).assets).toBe(0);
  });
});

describe('pagos de cobros detectados', () => {
  const t0 = Date.now();
  async function conCetina(monto = 50_000) {
    await addAccount({ name: 'Nequi', kind: 'wallet', balance: 100_000, currency: 'COP' });
    await addReceivable({ debtor: 'Cetina', amount: monto, dueDate: null, note: null });
  }
  const aviso = (quien: string, n: string) => ({ packageName: 'com.nequi.MobileApp', text: `${quien} te envió ${n}, ¡lo mejor!`, receivedAt: t0 });

  it('un ingreso que nombra al deudor se propone y, al aceptarlo, descuenta el cobro y no cuenta como ingreso', async () => {
    await conCetina();
    await ingestNotification(aviso('YOJHAN CETINA', '30.000'));
    const s = await findPaymentSuggestions();
    expect(s).toHaveLength(1);
    expect(s[0]).toMatchObject({ debtor: 'Cetina', amount: 30_000, left: 50_000 });
    await applyPaymentSuggestion(s[0]!);
    expect((await listReceivables())[0]!.paid).toBe(30_000);
    expect((await monthTotals(monthKey())).income).toBe(0);
    expect(await findPaymentSuggestions()).toHaveLength(0);
  });

  it('otra persona, o un monto mayor a la deuda, no se proponen', async () => {
    await conCetina(20_000);
    await ingestNotification(aviso('MARIA LOPEZ', '10.000'));
    await ingestNotification({ ...aviso('YOJHAN CETINA', '30.000'), receivedAt: t0 + 120_000 });
    expect(await findPaymentSuggestions()).toHaveLength(0);
  });

  it('"no es de esa deuda" lo oculta', async () => {
    await conCetina();
    await ingestNotification(aviso('YOJHAN CETINA', '30.000'));
    const [s] = await findPaymentSuggestions();
    await dismissSuggestion(s!.txId);
    expect(await findPaymentSuggestions()).toHaveLength(0);
  });
});

describe('ajustar deudas', () => {
  const informal = () => createDebt({ name: 'Cetina', kind: 'informal', balance: 300_000, monthlyPayment: 0, annualRatePct: 0, dueDay: null });

  it('aumentar y corregir a la baja cambian el saldo sin tocar cuentas y quedan en el historial', async () => {
    await addAccount({ name: 'Nu', kind: 'savings', balance: 100_000, currency: 'COP' });
    const id = await informal();
    await increaseDebt(id, 100_000, 'me prestó más');
    expect((await getDebt(id))!.balance).toBe(400_000);
    expect((await getNetWorth()).liabilities).toBe(400_000);
    await decreaseDebt(id, 50_000, null);
    expect((await getDebt(id))!.balance).toBe(350_000);
    expect((await listAccounts())[0]!.balance).toBe(100_000);
    expect(await listAdjustments(id)).toHaveLength(2);
  });

  it('pagar en persona no toca cuentas, pagar desde una cuenta la descuenta y a cero se cierra', async () => {
    await addAccount({ name: 'Nu', kind: 'savings', balance: 500_000, currency: 'COP' });
    const accountId = (await listAccounts())[0]!.id;
    const id = await informal();
    await payDebtCapital(id, 100_000, null);
    expect((await getDebt(id))!.balance).toBe(200_000);
    expect((await listAccounts())[0]!.balance).toBe(500_000);
    await payDebtCapital(id, 200_000, accountId);
    expect((await listAccounts())[0]!.balance).toBe(300_000);
    expect((await getDebt(id))!.status).toBe('paid');
  });

  it('un plan con calendario de cuotas no admite cambiar el saldo suelto', async () => {
    const r = await createInstallmentPurchase(
      { type: 'expense', amount: 300_000, merchant: 'Falabella', categoryId: 'cat_compras', paymentMethod: 'credit' },
      { name: 'Falabella', provider: null, parentDebtId: null, installments: 3, mode: { kind: 'zero', feePerInstallment: 0 }, firstDueDate: FIRST_DUE },
    );
    await expect(increaseDebt(r.planId, 1_000, null)).rejects.toThrow();
  });

  it('el cupo de la tarjeta se puede subir', async () => {
    const { cardId } = await setup();
    await setCreditLimit(cardId, 3_000_000);
    expect((await getDebt(cardId))!.credit_limit).toBe(3_000_000);
    expect((await cardSummary((await getDebt(cardId))!)).available).toBe(3_000_000);
    await expect(setCreditLimit(cardId, 0)).rejects.toThrow();
  });
});

describe('remitentes permitidos', () => {
  it('normaliza a una sola palabra, sin tildes', () => {
    expect(normalizeSender('Sistecrédito')).toBe('sistecredito');
    expect(normalizeSender('  ~Addi Colombia')).toBe('addi');
    expect(normalizeSender('ab')).toBeNull();
    expect(normalizeSender('***')).toBeNull();
  });

  it('sin ajustes usa los originales; un paquete original nunca queda sin regla; WhatsApp siempre bloqueado', async () => {
    expect((await getSenderRules())['com.google.android.apps.messages']).toEqual(['tigo']);
    await saveSenderRules({ 'com.google.android.apps.messages': ['tigo', 'bancolombia'] });
    const r = await getSenderRules();
    expect(r['com.google.android.apps.messages']).toEqual(['tigo', 'bancolombia']);
    expect(r['com.samsung.android.messaging']).toEqual([]); // lista vacía = no se lee nada, nunca "todo"
    expect(r['com.whatsapp']).toBeUndefined();
    expect(forNative(r)['com.whatsapp']).toEqual([]); // el servicio nativo recibe WhatsApp bloqueado
    await resetSenderRules();
    expect((await getSenderRules())['com.samsung.android.messaging']).toEqual(['tigo']);
  });
});

describe('deshacer movimientos automáticos', () => {
  it('lista lo que FinZen registró solo; deshacer devuelve el saldo y el aviso no se reimporta', async () => {
    await addAccount({ name: 'Nequi', kind: 'wallet', balance: 100_000, currency: 'COP' });
    const t0 = Math.floor(Date.now() / 60_000) * 60_000;
    const n = { packageName: 'com.nequi.MobileApp', text: 'Pagaste $18.500 en Tienda D1 con tu cuenta', receivedAt: t0 };
    expect(await ingestNotification(n)).toBe('imported');
    const [a] = await listRecentAuto(t0);
    expect(a).toMatchObject({ type: 'expense', amount: 18_500, account: 'Nequi' });
    expect((await listAccounts())[0]!.balance).toBe(81_500);
    expect(await undoAuto(a!.id)).toBe(true);
    expect((await listAccounts())[0]!.balance).toBe(100_000);
    expect(await listRecentAuto(t0)).toHaveLength(0);
    expect(await ingestNotification({ ...n, receivedAt: t0 + 5_000 })).toBe('duplicate');
  });
});

describe('modo demo', () => {
  it('carga datos de ejemplo, suman al patrimonio y se quitan sin dejar rastro', async () => {
    await loadDemo();
    expect(await isDemoLoaded()).toBe(true);
    expect((await getNetWorth()).assets).toBeGreaterThan(1_000_000);
    await removeDemo();
    expect(await isDemoLoaded()).toBe(false);
    expect((await getNetWorth()).assets).toBe(0);
    const db = holder.db as any;
    for (const t of ['accounts', 'transactions', 'debts', 'debt_installments', 'receivables', 'receivable_payments', 'net_worth_snapshots']) {
      expect(await db.getAllAsync('SELECT 1 FROM ' + t)).toHaveLength(0);
    }
  });

  it('se niega si ya hay datos reales', async () => {
    await addAccount({ name: 'Nu', kind: 'savings', balance: 1, currency: 'COP' });
    await expect(loadDemo()).rejects.toThrow();
  });
});

describe('pago de cuotas por PSE', () => {
  const t0 = Math.floor(Date.now() / 60_000) * 60_000;
  const nuPse = (receivedAt: number) => ({ packageName: 'com.nu.production', title: 'Nu', text: 'Pago aprobado por $123.083,30 Pagaste en P.A. ADDI con tu cuenta de ahorros. Si tienes dudas contáctanos via chat.', receivedAt });
  async function conPlan() {
    await addAccount({ name: 'Nu', kind: 'savings', balance: 500_000, currency: 'COP' });
    return createInstallmentPurchase(
      { type: 'expense', amount: 369_249, merchant: 'Audifonos', categoryId: 'cat_compras', paymentMethod: 'bnpl' },
      { name: 'Addi Audifonos', provider: 'Addi', parentDebtId: null, installments: 3, mode: { kind: 'zero', feePerInstallment: 0 }, firstDueDate: FIRST_DUE },
    );
  }

  it('el pago aprobado por PSE marca la cuota de Addi y descuenta de la cuenta; repetirlo no paga otra', async () => {
    const r = await conPlan();
    expect(await ingestNotification(nuPse(t0))).toBe('imported');
    const insts = await getInstallments(r.planId);
    expect(insts[0]!.paid_at).not.toBeNull();
    expect(insts[1]!.paid_at).toBeNull();
    expect((await listAccounts())[0]!.balance).toBe(500_000 - 123_083);
    expect(await ingestNotification(nuPse(t0 + 120_000))).toBe('duplicate');
    expect((await getInstallments(r.planId))[1]!.paid_at).toBeNull();
  });

  it('otro aviso del mismo pago, con distinto texto, no lo cuenta dos veces', async () => {
    const r = await conPlan();
    await ingestNotification(nuPse(t0));
    const again = { packageName: 'com.nu.production', title: 'Nu', text: 'Pago aprobado por $123.083,30 Pagaste en ADDI SAS con tu cuenta de ahorros.', receivedAt: t0 + 180_000 };
    expect(await ingestNotification(again)).toBe('duplicate');
    expect((await getInstallments(r.planId))[1]!.paid_at).toBeNull();
    expect((await listAccounts())[0]!.balance).toBe(500_000 - 123_083);
  });

  it('un pago por PSE a un proveedor sin deuda registrada queda como gasto normal', async () => {
    await addAccount({ name: 'Nu', kind: 'savings', balance: 500_000, currency: 'COP' });
    const out = await ingestNotification({ packageName: 'com.nu.production', title: 'Nu', text: 'Pago aprobado por $50.000,00 Pagaste en TIENDA XYZ con tu cuenta de ahorros.', receivedAt: t0 });
    expect(out).toBe('imported');
    expect((await listAccounts())[0]!.balance).toBe(450_000);
  });

  it('el aviso "Tienes un pago por..." no se registra ni llega a Borradores', async () => {
    await conPlan();
    const out = await ingestNotification({ packageName: 'com.nu.production', title: 'Tienes un pago por $123.083,30 de P.A. ADDI', text: 'Completa tu pago de forma fácil y segura en tu app Nu.', receivedAt: t0 });
    expect(out).toBe('discarded_unparsed');
    const db = holder.db as any;
    expect(await db.getAllAsync("SELECT id FROM notifications_log WHERE outcome='discarded_unparsed'")).toHaveLength(0);
    expect((await listAccounts())[0]!.balance).toBe(500_000);
  });
});

describe('asignar un gasto a una deuda', () => {
  it('lo convierte en pago: baja la deuda, no vuelve a tocar la cuenta y deja de ser gasto del mes', async () => {
    await addAccount({ name: 'Nu', kind: 'savings', balance: 500_000, currency: 'COP' });
    const accountId = (await listAccounts())[0]!.id;
    const debtId = await createDebt({ name: 'Cetina', kind: 'informal', balance: 300_000, monthlyPayment: 0, annualRatePct: 0, dueDay: null });
    const tx = await createTransaction({ type: 'expense', amount: 50_000, merchant: 'Tienda', categoryId: 'cat_otros', accountId, paymentMethod: 'debit' });
    expect((await listAccounts())[0]!.balance).toBe(450_000);
    expect((await monthTotals(monthKey())).expense).toBe(50_000);
    await assignExpenseToDebt(tx, debtId);
    expect((await getDebt(debtId))!.balance).toBe(250_000);
    expect((await listAccounts())[0]!.balance).toBe(450_000);
    const m = await monthTotals(monthKey());
    expect(m.expense).toBe(0);
    expect(m.debtPayments).toBe(50_000);
    await expect(assignExpenseToDebt(tx, debtId)).rejects.toThrow();
  });

  it('en un plan con cuotas marca la próxima cuota si el valor coincide, y rechaza si no', async () => {
    await addAccount({ name: 'Nu', kind: 'savings', balance: 500_000, currency: 'COP' });
    const r = await createInstallmentPurchase(
      { type: 'expense', amount: 300_000, merchant: 'Falabella', categoryId: 'cat_compras', paymentMethod: 'bnpl' },
      { name: 'Falabella', provider: null, parentDebtId: null, installments: 3, mode: { kind: 'zero', feePerInstallment: 0 }, firstDueDate: FIRST_DUE },
    );
    const insts = await getInstallments(r.planId);
    const bad = await createTransaction({ type: 'expense', amount: 5_000, merchant: 'X', categoryId: 'cat_otros', paymentMethod: 'cash' });
    await expect(assignExpenseToDebt(bad, r.planId)).rejects.toThrow();
    const ok = await createTransaction({ type: 'expense', amount: insts[0]!.total, merchant: 'Pago cuota', categoryId: 'cat_otros', paymentMethod: 'cash' });
    await assignExpenseToDebt(ok, r.planId);
    expect((await getInstallments(r.planId))[0]!.paid_at).not.toBeNull();
    expect((await getDebt(r.planId))!.balance).toBe(300_000 - insts[0]!.principal);
  });
});
describe('saldos: ediciones y ajustes', () => {
  beforeEach(async () => { holder.db = await freshDb(); });

  it('editar un movimiento conserva su fecha y no mueve el saldo dos veces', async () => {
    const { accountId } = await setup();
    const at = Date.now() - 15 * 86_400_000;
    const id = await createTransaction({ type: 'expense', amount: 50_000, merchant: 'Tienda', categoryId: 'cat_otros', accountId, paymentMethod: 'debit', occurredAt: at });
    expect((await listAccounts())[0]!.balance).toBe(950_000);
    const { updateTransaction, getTransaction } = await import('./transactions');
    expect(await updateTransaction(id, { type: 'expense', amount: 30_000, merchant: 'Tienda', categoryId: 'cat_otros', accountId, paymentMethod: 'debit' })).toBe(true);
    expect((await listAccounts())[0]!.balance).toBe(970_000);
    expect((await getTransaction(id))!.occurred_at).toBe(at);
  });

  it('ajustar saldo no cuenta como ingreso ni gasto del mes', async () => {
    const { accountId } = await setup();
    const { reconcileAccountBalance } = await import('./repo');
    const db = holder.db;
    await db.withTransactionAsync(() => reconcileAccountBalance(db, accountId, 1_200_000));
    expect((await listAccounts())[0]!.balance).toBe(1_200_000);
    const t = await monthTotals(monthKey());
    expect(t.income).toBe(0);
    expect(t.expense).toBe(0);
  });

  it('borrar una transferencia devuelve el saldo a las dos cuentas', async () => {
    const { accountId } = await setup();
    await addAccount({ name: 'Nequi', kind: 'wallet', balance: 0, currency: 'COP' });
    const to = (await listAccounts()).find((a) => a.name === 'Nequi')!.id;
    await createTransfer(accountId, to, 100_000);
    const db = holder.db;
    const leg = await db.getFirstAsync("SELECT id FROM transactions WHERE category_id='cat_transferencia'");
    expect(await deleteTransaction(leg.id)).toBe(true);
    const accs = await listAccounts();
    expect(accs.find((a) => a.id === accountId)!.balance).toBe(1_000_000);
    expect(accs.find((a) => a.id === to)!.balance).toBe(0);
  });
});

describe('avisos duplicados con distinto texto', () => {
  beforeEach(async () => { holder.db = await freshDb(); });
  const t0 = Math.floor(Date.now() / 60_000) * 60_000;

  it('mismo monto y tipo en 5 minutos es el mismo evento', async () => {
    await addAccount({ name: 'Nu', kind: 'savings', balance: 500_000, currency: 'COP' });
    const a = { packageName: 'com.nu.production', title: 'Nu', text: 'Pago aprobado por $120.869,00 Pagaste en TIENDA XYZ con tu cuenta de ahorros.', receivedAt: t0 };
    const b = { packageName: 'com.nu.production', title: 'Nu', text: 'Pagaste $120.869 en TIENDA XYZ', receivedAt: t0 + 3 * 60_000 };
    expect(await ingestNotification(a)).toBe('imported');
    expect(await ingestNotification(b)).toBe('duplicate');
    expect((await listAccounts())[0]!.balance).toBe(500_000 - 120_869);
  });

  it('el mismo monto fuera de la ventana sí se importa', async () => {
    await addAccount({ name: 'Nu', kind: 'savings', balance: 500_000, currency: 'COP' });
    const a = { packageName: 'com.nu.production', title: 'Nu', text: 'Pago aprobado por $120.869,00 Pagaste en TIENDA XYZ con tu cuenta de ahorros.', receivedAt: t0 };
    const b = { packageName: 'com.nu.production', title: 'Nu', text: 'Pagaste $120.869 en OTRA TIENDA', receivedAt: t0 + 20 * 60_000 };
    expect(await ingestNotification(a)).toBe('imported');
    expect(await ingestNotification(b)).toBe('imported');
  });
});
describe('mantenimiento: sin cuenta, duplicados y papelera', () => {
  beforeEach(async () => { holder.db = await freshDb(); });
  const t0 = Date.now() - 3_600_000;
  const gasto = { packageName: 'com.nequi.MobileApp', title: 'Nequi', text: 'Pagaste $18.500 en Tienda D1 con tu cuenta. Saldo $420.000', receivedAt: t0 };

  it('asignar sin cuenta: suma al saldo', async () => {
    const m = await import('./maintenance');
    expect(await ingestNotification(gasto)).toBe('imported');
    const groups = await m.listUnassignedGroups();
    expect(groups).toHaveLength(1);
    expect(groups[0]).toMatchObject({ pkg: 'com.nequi.MobileApp', count: 1, net: -18_500 });
    await addAccount({ name: 'Billetera', kind: 'wallet', balance: 100_000, currency: 'COP' });
    const acc = (await listAccounts())[0]!.id;
    expect(await m.assignUnassigned(acc, { moveBalance: true })).toBe(1);
    expect((await listAccounts())[0]!.balance).toBe(81_500);
    expect(await m.listUnassignedGroups()).toHaveLength(0);
  });

  it('asignar sin cuenta: solo asignar no mueve el saldo', async () => {
    const m = await import('./maintenance');
    await ingestNotification(gasto);
    await addAccount({ name: 'Billetera', kind: 'wallet', balance: 100_000, currency: 'COP' });
    const acc = (await listAccounts())[0]!.id;
    expect(await m.assignUnassigned(acc, { moveBalance: false })).toBe(1);
    expect((await listAccounts())[0]!.balance).toBe(100_000);
  });

  it('detecta duplicados cercanos y se pueden borrar o descartar', async () => {
    const m = await import('./maintenance');
    await addAccount({ name: 'Nu', kind: 'savings', balance: 500_000, currency: 'COP' });
    const accountId = (await listAccounts())[0]!.id;
    const base = { type: 'expense' as const, amount: 120_869, categoryId: 'cat_otros', accountId, paymentMethod: 'debit' as const, source: 'notification' as const };
    await createTransaction({ ...base, merchant: 'P', occurredAt: t0 });
    await createTransaction({ ...base, merchant: null, occurredAt: t0 + 4 * 60_000 });
    const pairs = await m.findDuplicates();
    expect(pairs).toHaveLength(1);
    await m.dismissDuplicate(pairs[0]!.key);
    expect(await m.findDuplicates()).toHaveLength(0);
    expect(await m.deleteDuplicate(pairs[0]!.b.id)).toBe(true);
    expect((await listAccounts())[0]!.balance).toBe(500_000 - 120_869);
  });

  it('la papelera restaura un movimiento y su saldo', async () => {
    const m = await import('./maintenance');
    await addAccount({ name: 'Nu', kind: 'savings', balance: 100_000, currency: 'COP' });
    const accountId = (await listAccounts())[0]!.id;
    const id = await createTransaction({ type: 'expense', amount: 30_000, merchant: 'Tienda', categoryId: 'cat_otros', accountId, paymentMethod: 'debit' });
    expect(await deleteTransaction(id)).toBe(true);
    expect((await listAccounts())[0]!.balance).toBe(100_000);
    expect((await m.listTrash()).map((r) => r.id)).toEqual([id]);
    expect(await m.restoreTransaction(id)).toBe(true);
    expect((await listAccounts())[0]!.balance).toBe(70_000);
    expect(await m.listTrash()).toHaveLength(0);
  });
});
describe('mantenimiento: sin cuenta, duplicados y papelera', () => {
  beforeEach(async () => { holder.db = await freshDb(); });
  const t0 = Date.now() - 3_600_000;
  const gasto = { packageName: 'com.nequi.MobileApp', title: 'Nequi', text: 'Pagaste $18.500 en Tienda D1 con tu cuenta. Saldo $420.000', receivedAt: t0 };

  it('asignar sin cuenta: suma al saldo', async () => {
    const m = await import('./maintenance');
    expect(await ingestNotification(gasto)).toBe('imported');
    const groups = await m.listUnassignedGroups();
    expect(groups).toHaveLength(1);
    expect(groups[0]).toMatchObject({ pkg: 'com.nequi.MobileApp', count: 1, net: -18_500 });
    await addAccount({ name: 'Billetera', kind: 'wallet', balance: 100_000, currency: 'COP' });
    const acc = (await listAccounts())[0]!.id;
    expect(await m.assignUnassigned(acc, { moveBalance: true })).toBe(1);
    expect((await listAccounts())[0]!.balance).toBe(81_500);
    expect(await m.listUnassignedGroups()).toHaveLength(0);
  });

  it('asignar sin cuenta: solo asignar no mueve el saldo', async () => {
    const m = await import('./maintenance');
    await ingestNotification(gasto);
    await addAccount({ name: 'Billetera', kind: 'wallet', balance: 100_000, currency: 'COP' });
    const acc = (await listAccounts())[0]!.id;
    expect(await m.assignUnassigned(acc, { moveBalance: false })).toBe(1);
    expect((await listAccounts())[0]!.balance).toBe(100_000);
  });

  it('detecta duplicados cercanos y se pueden borrar o descartar', async () => {
    const m = await import('./maintenance');
    await addAccount({ name: 'Nu', kind: 'savings', balance: 500_000, currency: 'COP' });
    const accountId = (await listAccounts())[0]!.id;
    const base = { type: 'expense' as const, amount: 120_869, categoryId: 'cat_otros', accountId, paymentMethod: 'debit' as const, source: 'notification' as const };
    await createTransaction({ ...base, merchant: 'P', occurredAt: t0 });
    await createTransaction({ ...base, merchant: null, occurredAt: t0 + 4 * 60_000 });
    const pairs = await m.findDuplicates();
    expect(pairs).toHaveLength(1);
    await m.dismissDuplicate(pairs[0]!.key);
    expect(await m.findDuplicates()).toHaveLength(0);
    expect(await m.deleteDuplicate(pairs[0]!.b.id)).toBe(true);
    expect((await listAccounts())[0]!.balance).toBe(500_000 - 120_869);
  });

  it('la papelera restaura un movimiento y su saldo', async () => {
    const m = await import('./maintenance');
    await addAccount({ name: 'Nu', kind: 'savings', balance: 100_000, currency: 'COP' });
    const accountId = (await listAccounts())[0]!.id;
    const id = await createTransaction({ type: 'expense', amount: 30_000, merchant: 'Tienda', categoryId: 'cat_otros', accountId, paymentMethod: 'debit' });
    expect(await deleteTransaction(id)).toBe(true);
    expect((await listAccounts())[0]!.balance).toBe(100_000);
    expect((await m.listTrash()).map((r) => r.id)).toEqual([id]);
    expect(await m.restoreTransaction(id)).toBe(true);
    expect((await listAccounts())[0]!.balance).toBe(70_000);
    expect(await m.listTrash()).toHaveLength(0);
  });
});
describe('buscar, comparar y gastos inusuales', () => {
  beforeEach(async () => { holder.db = await freshDb(); });
  const DAY = 86_400_000;

  it('busca por texto y por tipo en todos los meses', async () => {
    const m = await import('./insights');
    await addAccount({ name: 'Nu', kind: 'savings', balance: 1_000_000, currency: 'COP' });
    const accountId = (await listAccounts())[0]!.id;
    const base = { categoryId: 'cat_otros', accountId, paymentMethod: 'debit' as const };
    await createTransaction({ ...base, type: 'expense', amount: 10_000, merchant: 'Tienda D1', occurredAt: Date.now() - 80 * DAY });
    await createTransaction({ ...base, type: 'expense', amount: 20_000, merchant: 'Rappi', occurredAt: Date.now() - DAY });
    await createTransaction({ ...base, type: 'income', amount: 50_000, merchant: 'Salario tienda', occurredAt: Date.now() - 2 * DAY });
    expect((await m.searchTransactions({ text: 'TIENDA' })).map((r) => r.amount).sort()).toEqual([10_000, 50_000]);
    expect(await m.searchTransactions({ text: 'tienda', type: 'income' })).toHaveLength(1);
    expect(await m.searchTransactions({ text: '100%' })).toHaveLength(0);
    expect(await m.searchTransactions({ accountId })).toHaveLength(3);
  });

  it('compara el mes con el anterior y calcula variaciones', async () => {
    const m = await import('./insights');
    const { addMonthKey } = await import('@finzen/core');
    await addAccount({ name: 'Nu', kind: 'savings', balance: 1_000_000, currency: 'COP' });
    const accountId = (await listAccounts())[0]!.id;
    const now = new Date();
    const prevMid = new Date(now.getFullYear(), now.getMonth() - 1, 15, 12).getTime();
    const base = { categoryId: 'cat_otros', accountId, paymentMethod: 'debit' as const, type: 'expense' as const };
    await createTransaction({ ...base, amount: 100_000, merchant: 'A', occurredAt: prevMid });
    await createTransaction({ ...base, amount: 150_000, merchant: 'B' });
    const cmp = await m.compareMonths(monthKey());
    expect(cmp.previousMonth).toBe(addMonthKey(monthKey(), -1));
    expect(cmp.current.expense).toBe(150_000);
    expect(cmp.previous.expense).toBe(100_000);
    expect(cmp.categories[0]).toMatchObject({ current: 150_000, previous: 100_000, delta: 50_000 });
    expect(m.pctChange(150_000, 100_000)).toBe(50);
    expect(m.pctChange(5, 0)).toBeNull();
  });

  it('marca un gasto muy superior a tu promedio y no marca los normales', async () => {
    const m = await import('./insights');
    await addAccount({ name: 'Nu', kind: 'savings', balance: 5_000_000, currency: 'COP' });
    const accountId = (await listAccounts())[0]!.id;
    const base = { categoryId: 'cat_otros', accountId, paymentMethod: 'debit' as const, type: 'expense' as const };
    for (let i = 0; i < 12; i++) await createTransaction({ ...base, amount: 10_000, merchant: 'Cafe', occurredAt: Date.now() - (20 + i * 4) * DAY });
    await createTransaction({ ...base, amount: 200_000, merchant: 'Compra grande', occurredAt: Date.now() - DAY });
    await createTransaction({ ...base, amount: 15_000, merchant: 'Normal', occurredAt: Date.now() - DAY });
    const odd = await m.unusualExpenses();
    expect(odd).toHaveLength(1);
    expect(odd[0]).toMatchObject({ merchant: 'Compra grande', amount: 200_000, average: 10_000 });
  });

  it('sin historial suficiente no hay alertas; cuenta pendientes y lee la bitacora', async () => {
    const m = await import('./insights');
    const mt = await import('./maintenance');
    expect(await m.unusualExpenses()).toEqual([]);
    expect(await mt.cleanupCounts()).toEqual({ unassigned: 0, duplicates: 0, trash: 0 });
    await addAccount({ name: 'Nequi', kind: 'wallet', balance: 0, currency: 'COP' });
    await ingestNotification({ packageName: 'com.nequi.MobileApp', title: 'Nequi', text: 'Pagaste $18.500 en Tienda D1 con tu cuenta.', receivedAt: Date.now() - 3_600_000 });
    const log = await mt.recentNotificationLog(5);
    expect(log.length).toBeGreaterThan(0);
    expect(log[0]!.outcome).toBe('imported');
  });
});