import { toKg, type Weight } from './weight';

export const MAX_REPS_FOR_ESTIMATE = 12;

export function estimated1RMKg(weight: Weight, reps: number): number | null {
  if (reps < 1 || reps > MAX_REPS_FOR_ESTIMATE) return null;
  const kg = toKg(weight);
  if (reps === 1) return kg;
  return kg * (1 + reps / 30);
}
