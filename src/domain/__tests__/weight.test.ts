import { compareMass, displayCalculatedKg, displayValue, toKg } from '../weight';

describe('displayCalculatedKg', () => {
  it('rounds a calculated mass, such as an Estimated 1RM, to the nearest 0.5 kg', () => {
    expect(displayCalculatedKg(116.6667, 'kg')).toBe(116.5);
    expect(displayCalculatedKg(112.27, 'kg')).toBe(112.5);
  });

  it('converts a calculated mass to the nearest 1 lb', () => {
    expect(displayCalculatedKg(116.6667, 'lb')).toBe(257);
  });
});

describe('displayValue', () => {
  it('shows a weight already in the Display Unit exactly as entered', () => {
    expect(displayValue({ value: 102.25, unit: 'kg' }, 'kg')).toBe(102.25);
    expect(displayValue({ value: 223.7, unit: 'lb' }, 'lb')).toBe(223.7);
  });

  it('rounds kg converted to lb to the nearest 1 lb', () => {
    expect(displayValue({ value: 100, unit: 'kg' }, 'lb')).toBe(220);
    expect(displayValue({ value: 102.5, unit: 'kg' }, 'lb')).toBe(226);
  });

  it('rounds lb converted to kg to the nearest 0.5 kg', () => {
    expect(displayValue({ value: 225, unit: 'lb' }, 'kg')).toBe(102);
    expect(displayValue({ value: 135, unit: 'lb' }, 'kg')).toBe(61);
    expect(displayValue({ value: 45, unit: 'lb' }, 'kg')).toBe(20.5);
  });

  it('never changes the stored weight, so toggling back shows the original', () => {
    const logged = { value: 100, unit: 'kg' } as const;
    displayValue(logged, 'lb');
    expect(displayValue(logged, 'kg')).toBe(100);
  });
});

describe('compareMass', () => {
  it('compares exact mass across units, not rounded display values', () => {
    // Both display as "220 lb", but 100 kg is heavier.
    expect(compareMass({ value: 100, unit: 'kg' }, { value: 220, unit: 'lb' })).toBeGreaterThan(0);
  });

  it('converts lb to kg exactly', () => {
    expect(toKg({ value: 1, unit: 'lb' })).toBeCloseTo(0.45359237, 10);
  });
});
