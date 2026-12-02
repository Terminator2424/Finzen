import { describe, expect, it } from 'vitest';
import { filterRestoredSettings } from './restore';

describe('ajustes restaurables nuevos', () => {
  it('conserva el reto de 52 semanas y el arrastre', () => {
    const out = filterRestoredSettings([
      { key: 'challenge52', value: JSON.stringify({ base: 1000, done: [1, 2, 3] }) },
      { key: 'budget_carryover', value: '1' },
    ]);
    expect(out.map((r) => r.key)).toEqual(['challenge52', 'budget_carryover']);
  });
  it('rechaza valores malformados', () => {
    const out = filterRestoredSettings([
      { key: 'challenge52', value: 'no es json' },
      { key: 'challenge52', value: JSON.stringify({ base: -1, done: [] }) },
      { key: 'challenge52', value: JSON.stringify({ base: 1000, done: [99] }) },
      { key: 'challenge52', value: JSON.stringify({ base: 1000, done: new Array(60).fill(1) }) },
      { key: 'budget_carryover', value: '2' },
    ]);
    expect(out).toEqual([]);
  });
});