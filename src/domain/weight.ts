export type WeightUnit = 'kg' | 'lb';

export type Weight = { value: number; unit: WeightUnit };

const KG_PER_LB = 0.45359237;

export function toKg(weight: Weight): number {
  return weight.unit === 'kg' ? weight.value : weight.value * KG_PER_LB;
}

export function compareMass(a: Weight, b: Weight): number {
  return toKg(a) - toKg(b);
}

export function displayValue(weight: Weight, displayUnit: WeightUnit): number {
  if (weight.unit === displayUnit) return weight.value;
  return displayCalculatedKg(toKg(weight), displayUnit);
}

export function displayCalculatedKg(kg: number, displayUnit: WeightUnit): number {
  if (displayUnit === 'kg') return Math.round(kg * 2) / 2;
  return Math.round(kg / KG_PER_LB);
}
