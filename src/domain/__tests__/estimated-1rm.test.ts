import { estimated1RMKg } from '../estimated-1rm';

describe('estimated1RMKg', () => {
  it('uses the Epley formula', () => {
    expect(estimated1RMKg({ value: 100, unit: 'kg' }, 5)).toBeCloseTo(116.667, 3);
  });

  it('counts a single as its own weight', () => {
    expect(estimated1RMKg({ value: 140, unit: 'kg' }, 1)).toBe(140);
  });

  it('works in kg for sets logged in lb', () => {
    expect(estimated1RMKg({ value: 225, unit: 'lb' }, 1)).toBeCloseTo(102.058, 3);
  });

  it('ignores sets above 12 reps and sets with no reps', () => {
    expect(estimated1RMKg({ value: 60, unit: 'kg' }, 12)).not.toBeNull();
    expect(estimated1RMKg({ value: 60, unit: 'kg' }, 13)).toBeNull();
    expect(estimated1RMKg({ value: 60, unit: 'kg' }, 0)).toBeNull();
  });
});
