import type { SetValues } from '@/db/set-values';
import { formatDuration } from '@/domain/duration';
import type { ExerciseKind } from '@/domain/exercise';
import { setNumbers } from '@/domain/set-number';
import { displayValue, type Weight, type WeightUnit } from '@/domain/weight';

export function weightText(weight: Weight, displayUnit: WeightUnit): string {
  return `${displayValue(weight, displayUnit)} ${displayUnit}`;
}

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

export function setName(sets: readonly { isWarmUp: boolean }[], index: number): string {
  return sets[index].isWarmUp ? 'Warm-up Set' : `Set ${setNumbers(sets)[index]}`;
}
