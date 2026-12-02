import { describe, expect, it } from 'vitest';
import { futureValue, monthlyForGoal, monthsToGoal } from './savingsCalc';

describe('futureValue', () => {
  it('sin rendimiento es suma simple', () => {
    expect(futureValue(1000, 100, 0, 12)).toBe(2200);
  });
  it('con rendimiento crece mas que la suma simple', () => {
    const v = futureValue(0, 100_000, 0.12, 12);
    expect(v).toBeGreaterThan(1_200_000);
    expect(v).toBeLessThan(1_300_000);
  });
  it('0 meses devuelve el capital', () => {
    expect(futureValue(500, 100, 0.1, 0)).toBe(500);
  });
});

describe('monthsToGoal', () => {
  it('ya cumplida', () => expect(monthsToGoal(100, 200, 0, 0.1)).toBe(0));
  it('sin rendimiento', () => expect(monthsToGoal(1200, 0, 100, 0)).toBe(12));
  it('imposible sin aporte ni rendimiento', () => expect(monthsToGoal(100, 10, 0, 0)).toBeNull());
  it('solo con rendimiento llega', () => expect(monthsToGoal(2000, 1000, 0, 0.1)).toBeGreaterThan(0));
});

describe('monthlyForGoal', () => {
  it('sin rendimiento', () => expect(monthlyForGoal(1200, 0, 12, 0)).toBe(100));
  it('el aporte calculado alcanza la meta', () => {
    const m = monthlyForGoal(10_000_000, 1_000_000, 24, 0.08);
    expect(futureValue(1_000_000, m, 0.08, 24)).toBeGreaterThanOrEqual(10_000_000 - 5);
    expect(m).toBeLessThan(375_000);
  });
  it('si el capital ya basta, 0', () => expect(monthlyForGoal(100, 1000, 12, 0.05)).toBe(0));
});