export type WeightUnit = 'kg' | 'lb';

/** A weight exactly as the lifter entered it. Never normalised on storage (see ADR 0002). */
export type Weight = { value: number; unit: WeightUnit };

const KG_PER_LB = 0.45359237;

export function toKg(weight: Weight): number {
  return weight.unit === 'kg' ? weight.value : weight.value * KG_PER_LB;
}

/** Positive if `a` is heavier than `b`, by exact mass regardless of unit. */
export function compareMass(a: Weight, b: Weight): number {
  return toKg(a) - toKg(b);
}

/**
 * The number to show for `weight` in the Display Unit. A weight already in the
 * Display Unit is shown as entered; a converted one is rounded to the nearest
 * 0.5 kg or 1 lb.
 */
export function displayValue(weight: Weight, displayUnit: WeightUnit): number {
  if (weight.unit === displayUnit) return weight.value;
  if (displayUnit === 'kg') return Math.round(toKg(weight) * 2) / 2;
  return Math.round(toKg(weight) / KG_PER_LB);
}

/**
 * The number to show for a calculated mass in kg, such as an Estimated 1RM, in
 * the Display Unit. Nobody entered it, so it is always rounded: to the nearest
 * 0.5 kg or 1 lb.
 */
export function displayCalculatedKg(kg: number, displayUnit: WeightUnit): number {
  if (displayUnit === 'kg') return Math.round(kg * 2) / 2;
  return Math.round(kg / KG_PER_LB);
}
