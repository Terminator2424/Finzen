import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = { getAllAsync: vi.fn(), getFirstAsync: vi.fn(), runAsync: vi.fn(), withTransactionAsync: vi.fn(async (fn: () => Promise<unknown>) => { await fn(); }) };
vi.mock('./db', () => ({ getDb: async () => db }));
vi.mock('./repo', () => ({ uid: () => 'id', writeRow: vi.fn(), patchRow: vi.fn(), softDelete: vi.fn() }));
vi.mock('./transactions', () => ({ createTransfer: vi.fn(async () => undefined), createTransaction: vi.fn(), deleteTransaction: vi.fn(), budgetCarryover: vi.fn() }));

import * as tx from './transactions';
import { contributeGoalReal, setGoalAccount } from './planning';

beforeEach(() => { vi.clearAllMocks(); db.getFirstAsync.mockReset(); db.runAsync.mockReset(); });

describe('metas con cuenta real', () => {
  it('asigna la cuenta de la meta', async () => {
    await setGoalAccount('g1', 'acc_ahorros');
    expect(db.runAsync).toHaveBeenCalledWith(expect.stringContaining('account_id'), ['acc_ahorros', expect.any(Number), 'g1']);
  });
  it('aportar mueve plata de la otra cuenta a la de la meta', async () => {
    db.getFirstAsync.mockResolvedValueOnce({ account_id: 'ahorros' });
    expect(await contributeGoalReal('g1', 'nu', 50_000.4, 1)).toBe(true);
    expect(tx.createTransfer).toHaveBeenCalledWith('nu', 'ahorros', 50_000);
    expect(db.runAsync).toHaveBeenCalledWith(expect.stringContaining('MAX(0,saved+?)'), [50_000, expect.any(Number), 'g1']);
  });
  it('retirar mueve plata de la cuenta de la meta a la otra', async () => {
    db.getFirstAsync.mockResolvedValueOnce({ account_id: 'ahorros' });
    await contributeGoalReal('g1', 'nu', 20_000, -1);
    expect(tx.createTransfer).toHaveBeenCalledWith('ahorros', 'nu', 20_000);
    expect(db.runAsync).toHaveBeenCalledWith(expect.any(String), [-20_000, expect.any(Number), 'g1']);
  });
  it('sin cuenta de meta solo ajusta el apartado', async () => {
    db.getFirstAsync.mockResolvedValueOnce({ account_id: null });
    expect(await contributeGoalReal('g1', 'nu', 10_000, 1)).toBe(false);
    expect(tx.createTransfer).not.toHaveBeenCalled();
    db.getFirstAsync.mockResolvedValueOnce({ account_id: 'nu' });
    expect(await contributeGoalReal('g1', 'nu', 10_000, 1)).toBe(false);
    expect(tx.createTransfer).not.toHaveBeenCalled();
  });
  it('rechaza montos no positivos', async () => {
    await expect(contributeGoalReal('g1', 'nu', 0, 1)).rejects.toThrow();
  });
});