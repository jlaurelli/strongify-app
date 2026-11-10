import type { SetValues } from '@/db/set-values';
import { formatDuration } from '@/domain/duration';
import type { ExerciseKind } from '@/domain/exercise';
import { setNumbers } from '@/domain/set-number';
import { displayValue, type Weight, type WeightUnit } from '@/domain/weight';

/** A weight in the Display Unit, such as "102 kg" for 225 lb. */
export function weightText(weight: Weight, displayUnit: WeightUnit): string {
  return `${displayValue(weight, displayUnit)} ${displayUnit}`;
}

/**
 * A Set in one line, in the Display Unit: "100 kg × 5", "12 reps", "+20 kg × 5" or "1:30".
 * A value not filled in yet shows as "—".
 */
export function setText(kind: ExerciseKind, values: SetValues, displayUnit: WeightUnit): string {
  const reps = values.reps ?? '—';
  const load = values.load ? weightText(values.load, displayUnit) : `— ${displayUnit}`;
  switch (kind) {
    case 'weightReps':
      return `${load} × ${reps}`;
    case 'weightedBodyweight':
      return `+${load} × ${reps}`;
    case 'bodyweightReps':
      return values.reps === null ? '— reps' : repsText(values.reps);
    case 'duration':
      return values.durationSeconds === null ? '—' : formatDuration(values.durationSeconds);
    default:
      throw new Error(`Unknown exercise kind: ${kind satisfies never}`);
  }
}

export function repsText(reps: number): string {
  return reps === 1 ? '1 rep' : `${reps} reps`;
}

/** A Set's name on screen: "Warm-up Set", or "Set n" numbered among the other Sets. */
export function setName(sets: readonly { isWarmUp: boolean }[], index: number): string {
  return sets[index].isWarmUp ? 'Warm-up Set' : `Set ${setNumbers(sets)[index]}`;
}
