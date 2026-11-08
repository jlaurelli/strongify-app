import { toKg, type Weight } from './weight';

/** Sets above this many reps are too unreliable to estimate a one-rep max from. */
export const MAX_REPS_FOR_ESTIMATE = 12;

/** Estimated 1RM in kg using the Epley formula, or null if the Set doesn't qualify. */
export function estimated1RMKg(weight: Weight, reps: number): number | null {
  if (reps < 1 || reps > MAX_REPS_FOR_ESTIMATE) return null;
  const kg = toKg(weight);
  if (reps === 1) return kg;
  return kg * (1 + reps / 30);
}
