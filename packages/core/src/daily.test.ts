import { describe, expect, it } from 'vitest';
import { dailyAllowance } from './daily';

describe('dailyAllowance', () => {
  it('reparte lo que queda entre los dias restantes (incluyendo hoy)', () => {
    const a = dailyAllowance(3_100_000, 1_000_000, 0, 11, 30);
    expect(a).toMatchObject({ remaining: 2_100_000, daysLeft: 20, perDay: 105_000, leftToday: 105_000, status: 'ok' });
  });
  it('descuenta lo gastado hoy del cupo del dia', () => {
    const a = dailyAllowance(3_100_000, 1_090_000, 90_000, 11, 30);
    expect(a.perDay).toBe(105_000);
    expect(a.leftToday).toBe(15_000);
    expect(a.status).toBe('tight');
  });
  it('se paso del dia o del presupuesto', () => {
    expect(dailyAllowance(3_100_000, 1_200_000, 200_000, 11, 30).status).toBe('over');
    const b = dailyAllowance(1_000_000, 1_200_000, 0, 11, 30);
    expect(b).toMatchObject({ remaining: 0, perDay: 0, status: 'over' });
  });
  it('ultimo dia del mes', () => {
    expect(dailyAllowance(100, 40, 0, 30, 30)).toMatchObject({ daysLeft: 1, perDay: 60 });
  });
});