import { formatDuration } from '@/domain/duration';
import type { ExerciseKind, LoggedSet, PerformanceByKind } from '@/domain/exercise';
import { displayValue, type Weight, type WeightUnit } from '@/domain/weight';

/** A weight in the Display Unit, such as "102 kg" for 225 lb. */
export function weightText(weight: Weight, displayUnit: WeightUnit): string {
  return `${displayValue(weight, displayUnit)} ${displayUnit}`;
}

/** What a logged Set recorded, in the Display Unit: "100 kg × 5", "12 reps", "+20 kg × 5" or "1:30". */
export function setText(kind: ExerciseKind, set: LoggedSet<ExerciseKind>, displayUnit: WeightUnit): string {
  switch (kind) {
    case 'weightReps': {
      const { weight, reps } = set as PerformanceByKind['weightReps'];
      return `${weightText(weight, displayUnit)} × ${reps}`;
    }
    case 'bodyweightReps':
      return repsText((set as PerformanceByKind['bodyweightReps']).reps);
    case 'weightedBodyweight': {
      const { addedLoad, reps } = set as PerformanceByKind['weightedBodyweight'];
      return `+${weightText(addedLoad, displayUnit)} × ${reps}`;
    }
    case 'duration':
      return formatDuration((set as PerformanceByKind['duration']).durationSeconds);
    default:
      throw new Error(`Unknown exercise kind: ${kind satisfies never}`);
  }
}

export function repsText(reps: number): string {
  return reps === 1 ? '1 rep' : `${reps} reps`;
}
