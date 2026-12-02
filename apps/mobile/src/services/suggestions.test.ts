import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = { getAllAsync: vi.fn() };
vi.mock('./db', () => ({ getDb: async () => db }));

import { suggestRecurring } from './suggestions';

const at = (m: number, d: number) => Date.UTC(2026, m - 1, d, 17);
beforeEach(() => db.getAllAsync.mockReset());

describe('suggestRecurring', () => {
  it('sugiere lo repetido y omite lo que ya es gasto fijo', async () => {
    const rows = (name: string, amt: number) => [8, 9, 10, 11].map((m) => ({ merchant: name, amount: amt, occurred_at: at(m, 15) }));
    db.getAllAsync
      .mockResolvedValueOnce([...rows('Netflix', 38_900), ...rows('Spotify', 17_900)])
      .mockResolvedValueOnce([{ name: 'spotify' }]);
    const r = await suggestRecurring(at(12, 1));
    expect(r.map((c) => c.merchant)).toEqual(['Netflix']);
    expect(db.getAllAsync.mock.calls[0]?.[1]).toEqual([at(12, 1) - 200 * 86_400_000]);
  });
  it('sin historial no sugiere nada', async () => {
    db.getAllAsync.mockResolvedValueOnce([]).mockResolvedValueOnce([]);
    expect(await suggestRecurring()).toEqual([]);
  });
});