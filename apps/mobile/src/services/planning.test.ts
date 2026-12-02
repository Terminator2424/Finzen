import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = {
  getAllAsync: vi.fn(),
  getFirstAsync: vi.fn(),
  runAsync: vi.fn(),
  withTransactionAsync: vi.fn(async (fn: () => Promise<unknown>) => { await fn(); }),
};
vi.mock('./db', () => ({ getDb: async () => db }));
vi.mock('./repo', () => ({
  uid: () => 'new-id',
  writeRow: vi.fn(async () => undefined),
  patchRow: vi.fn(async () => undefined),
  softDelete: vi.fn(async () => undefined),
}));
vi.mock('./transactions', () => ({
  createTransaction: vi.fn(async () => 'tx1'),
  deleteTransaction: vi.fn(async () => true),
  budgetCarryover: vi.fn(async () => new Map<string, number>([['cat_a', 5000]])),
}));

import * as repo from './repo';
import * as tx from './transactions';
import {
  addCategory, addGoal, applyDueRecurring, contributeGoal, deleteCategory, deleteGoal, getCarryoverEnabled,
  getCashflow, goalView, listAllCategories, listAutoApplied, listGoals, listMonthBudgets, renameCategory,
  setCarryoverEnabled, setMonthBudget, setRecurringAccount, setRecurringAuto, undoAutoApplied,
} from './planning';

beforeEach(() => {
  vi.clearAllMocks();
  db.getAllAsync.mockReset();
  db.getFirstAsync.mockReset();
  db.runAsync.mockReset();
});

const due = (over: Record<string, unknown> = {}) => ({
  id: 'r1', name: 'Netflix', amount: 30000, day_of_month: 15, category_id: 'cat_x', account_id: null, last_applied_month: null, ...over,
});

describe('applyDueRecurring', () => {
  it('registra el gasto cuando ya llego el dia y marca el mes', async () => {
    db.getAllAsync.mockResolvedValueOnce([due()]);
    expect(await applyDueRecurring('2026-12-20')).toBe(1);
    expect(repo.patchRow).toHaveBeenCalledWith(db, 'recurring_expenses', 'r1', { last_applied_month: '2026-12' });
    expect(tx.createTransaction).toHaveBeenCalledWith(expect.objectContaining({ type: 'expense', amount: 30000, merchant: 'Netflix', note: 'auto:fijo:r1:2026-12' }));
  });
  it('no registra antes del dia ni si ya se registro este mes', async () => {
    db.getAllAsync.mockResolvedValueOnce([due(), due({ id: 'r2', day_of_month: 5, last_applied_month: '2026-12' })]);
    expect(await applyDueRecurring('2026-12-10')).toBe(0);
    expect(tx.createTransaction).not.toHaveBeenCalled();
  });
  it('si falla crear el gasto, revierte la marca del mes', async () => {
    db.getAllAsync.mockResolvedValueOnce([due({ last_applied_month: '2026-11' })]);
    vi.mocked(tx.createTransaction).mockRejectedValueOnce(new Error('boom'));
    expect(await applyDueRecurring('2026-12-20')).toBe(0);
    expect(repo.patchRow).toHaveBeenLastCalledWith(db, 'recurring_expenses', 'r1', { last_applied_month: '2026-11' });
  });
});

describe('gastos automaticos registrados', () => {
  it('lista y deshace', async () => {
    db.getAllAsync.mockResolvedValueOnce([{ id: 't1', merchant: 'Netflix', amount: 30000, note: 'auto:fijo:r1:2026-12' }, { id: 't2', merchant: null, amount: 5, note: 'auto:fijo:r2:2026-12' }]);
    const list = await listAutoApplied('2026-12');
    expect(list[0]).toEqual({ txId: 't1', name: 'Netflix', amount: 30000, recurringId: 'r1', month: '2026-12' });
    expect(list[1]?.name).toBe('Gasto fijo');
    await undoAutoApplied(list[0]!);
    expect(tx.deleteTransaction).toHaveBeenCalledWith('t1');
    expect(repo.patchRow).toHaveBeenCalledWith(db, 'recurring_expenses', 'r1', { last_applied_month: null });
  });
  it('cambia automatico y cuenta', async () => {
    await setRecurringAuto('r1', true);
    expect(repo.patchRow).toHaveBeenCalledWith(db, 'recurring_expenses', 'r1', { auto_register: 1 });
    await setRecurringAuto('r1', false);
    expect(repo.patchRow).toHaveBeenCalledWith(db, 'recurring_expenses', 'r1', { auto_register: 0 });
    await setRecurringAccount('r1', 'acc');
    expect(repo.patchRow).toHaveBeenCalledWith(db, 'recurring_expenses', 'r1', { account_id: 'acc' });
  });
});

describe('metas de ahorro', () => {
  it('crea, valida, aporta, lista y borra', async () => {
    await expect(addGoal('  ', 100, null)).rejects.toThrow();
    await expect(addGoal('Viaje', 0, null)).rejects.toThrow();
    await addGoal(' Viaje ', 1000.4, '2027-06-30');
    expect(db.runAsync).toHaveBeenCalledWith(expect.stringContaining('INSERT INTO savings_goals'), expect.arrayContaining(['new-id', 'Viaje', 1000, 0, '2027-06-30']));
    await contributeGoal('g1', 250.6);
    expect(db.runAsync).toHaveBeenCalledWith(expect.stringContaining('MAX(0,saved+?)'), [251, expect.any(Number), 'g1']);
    await deleteGoal('g1');
    expect(db.runAsync).toHaveBeenCalledWith(expect.stringContaining('deleted_at'), expect.any(Array));
    db.getAllAsync.mockResolvedValueOnce([{ id: 'g1', name: 'Viaje', target: 100, saved: 50, due_date: null }]);
    expect(await listGoals()).toHaveLength(1);
  });
  it('goalView calcula el progreso', () => {
    expect(goalView({ id: 'g', name: 'x', target: 200, saved: 50, due_date: null, account_id: null }, '2026-12-01')).toMatchObject({ ratio: 0.25, status: 'no_date' });
  });
});

describe('getCashflow', () => {
  it('combina saldo, gastos fijos y cuotas', async () => {
    db.getFirstAsync.mockResolvedValueOnce({ s: 100000 });
    db.getAllAsync
      .mockResolvedValueOnce([{ name: 'Arriendo', amount: 60000, day_of_month: 5 }])
      .mockResolvedValueOnce([{ due_date: '2026-12-10', total: 70000, name: 'Addi' }]);
    const cf = await getCashflow(30, '2026-12-01');
    expect(cf.start).toBe(100000);
    expect(cf.events.map((e) => e.label)).toEqual(['Arriendo', 'Cuota Addi']);
    expect(cf.firstShortfall).toBe('2026-12-10');
  });
  it('sin cuentas el saldo es 0', async () => {
    db.getFirstAsync.mockResolvedValueOnce({ s: null });
    db.getAllAsync.mockResolvedValue([]);
    expect((await getCashflow(60, '2026-12-01')).start).toBe(0);
  });
});

describe('categorias propias', () => {
  it('lista', async () => {
    db.getAllAsync.mockResolvedValueOnce([{ id: 'c', name: 'X', kind: 'expense', is_system: 0 }]);
    expect(await listAllCategories()).toHaveLength(1);
  });
  it('crea, rechaza vacias y duplicadas', async () => {
    await expect(addCategory('  ', 'expense')).rejects.toThrow('nombre');
    db.getFirstAsync.mockResolvedValueOnce({ 1: 1 });
    await expect(addCategory('Comida', 'expense')).rejects.toThrow('Ya existe');
    db.getFirstAsync.mockResolvedValueOnce(null);
    await addCategory(' Mascotas ', 'expense');
    expect(repo.writeRow).toHaveBeenCalledWith(db, 'categories', expect.objectContaining({ id: 'new-id', name: 'Mascotas', is_system: 0 }));
  });
  it('renombra y borra dejando los movimientos sin categoria', async () => {
    await renameCategory('c1', '  Nuevo ');
    expect(repo.patchRow).toHaveBeenCalledWith(db, 'categories', 'c1', { name: 'Nuevo' });
    db.getAllAsync.mockResolvedValueOnce([{ id: 't1' }, { id: 't2' }]);
    await deleteCategory('c1');
    expect(repo.patchRow).toHaveBeenCalledWith(db, 'transactions', 't1', { category_id: null });
    expect(repo.patchRow).toHaveBeenCalledWith(db, 'transactions', 't2', { category_id: null });
    expect(repo.softDelete).toHaveBeenCalledWith(db, 'categories', 'c1');
  });
});

describe('presupuesto por mes', () => {
  it('une base, propio del mes y arrastre', async () => {
    db.getAllAsync
      .mockResolvedValueOnce([{ category_id: 'cat_a', name: 'Comida', amount: 100000 }, { category_id: 'cat_b', name: 'Ocio', amount: 50000 }])
      .mockResolvedValueOnce([{ category_id: 'cat_b', amount: 80000 }]);
    const lines = await listMonthBudgets('2026-12');
    expect(lines).toEqual([
      { categoryId: 'cat_a', name: 'Comida', base: 100000, override: null, carry: 5000 },
      { categoryId: 'cat_b', name: 'Ocio', base: 50000, override: 80000, carry: 0 },
    ]);
  });
  it('setMonthBudget: crea, actualiza y quita', async () => {
    db.getFirstAsync.mockResolvedValueOnce(null);
    await setMonthBudget('cat_a', '2026-12', 90000);
    expect(repo.writeRow).toHaveBeenCalledWith(db, 'budgets', expect.objectContaining({ category_id: 'cat_a', month: '2026-12', amount: 90000 }));
    db.getFirstAsync.mockResolvedValueOnce({ id: 'b1' });
    await setMonthBudget('cat_a', '2026-12', 95000);
    expect(repo.patchRow).toHaveBeenCalledWith(db, 'budgets', 'b1', { amount: 95000 });
    db.getFirstAsync.mockResolvedValueOnce({ id: 'b1' });
    await setMonthBudget('cat_a', '2026-12', null);
    expect(repo.softDelete).toHaveBeenCalledWith(db, 'budgets', 'b1');
    db.getFirstAsync.mockResolvedValueOnce(null);
    await setMonthBudget('cat_a', '2026-12', 0);
  });
  it('lee y guarda el interruptor de arrastre', async () => {
    db.getFirstAsync.mockResolvedValueOnce({ value: '1' });
    expect(await getCarryoverEnabled()).toBe(true);
    db.getFirstAsync.mockResolvedValueOnce(null);
    expect(await getCarryoverEnabled()).toBe(false);
    await setCarryoverEnabled(true);
    expect(db.runAsync).toHaveBeenCalledWith(expect.stringContaining('budget_carryover'), ['1', expect.any(Number)]);
    await setCarryoverEnabled(false);
    expect(db.runAsync).toHaveBeenLastCalledWith(expect.any(String), ['0', expect.any(Number)]);
  });
});