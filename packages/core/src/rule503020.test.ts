import { describe, expect, it } from 'vitest';
import { classifyBucket, evaluateRule } from './rule503020';

describe('classifyBucket', () => {
  it('necesidades, gustos y desconocidos', () => {
    expect(classifyBucket('Arriendo')).toBe('needs');
    expect(classifyBucket('Servicios públicos')).toBe('needs');
    expect(classifyBucket('Comida')).toBe('needs');
    expect(classifyBucket('Restaurantes')).toBe('wants');
    expect(classifyBucket('Ropa')).toBe('wants');
    expect(classifyBucket('Cosas raras')).toBe('wants');
  });
});

describe('evaluateRule', () => {
  it('sin ingresos no califica', () => {
    const r = evaluateRule(0, [{ name: 'Arriendo', total: 100 }]);
    expect(r.needs.pct).toBeNull();
    expect(r.needs.ok).toBeNull();
    expect(r.savings.amount).toBe(0);
  });
  it('reparte y juzga cada parte', () => {
    const r = evaluateRule(1000, [{ name: 'Arriendo', total: 400 }, { name: 'Mercado', total: 200 }, { name: 'Ocio', total: 100 }, { name: 'Vacia', total: 0 }]);
    expect(r.needs).toMatchObject({ amount: 600, ok: false });
    expect(r.wants).toMatchObject({ amount: 100, ok: true });
    expect(r.savings).toMatchObject({ amount: 300, ok: true });
    expect(r.needs.pct).toBeCloseTo(0.6);
  });
  it('el ahorro no baja de cero', () => {
    expect(evaluateRule(100, [{ name: 'Ocio', total: 500 }]).savings).toMatchObject({ amount: 0, ok: false });
  });
});