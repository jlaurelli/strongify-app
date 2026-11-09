import type { SetValues } from '@/db/set-values';
import { formatDuration } from '@/domain/duration';
import type { ExerciseKind } from '@/domain/exercise';
import { displayValue, type WeightUnit } from '@/domain/weight';

export type SetField = 'load' | 'reps' | 'durationSeconds';

export type FieldSpec = { field: SetField; label: string; integer: boolean };

/** The inputs a Set shows for each Exercise Kind. */
export const FIELDS_BY_KIND: Record<ExerciseKind, readonly FieldSpec[]> = {
  weightReps: [
    { field: 'load', label: 'Weight', integer: false },
    { field: 'reps', label: 'Reps', integer: true },
  ],
  bodyweightReps: [{ field: 'reps', label: 'Reps', integer: true }],
  weightedBodyweight: [
    { field: 'load', label: 'Added Load', integer: false },
    { field: 'reps', label: 'Reps', integer: true },
  ],
  duration: [{ field: 'durationSeconds', label: 'Duration', integer: true }],
};

/** How far one tap of − or + moves a field. */
export function stepFor(field: SetField, displayUnit: WeightUnit): number {
  if (field === 'load') return displayUnit === 'kg' ? 2.5 : 5;
  if (field === 'durationSeconds') return 5;
  return 1;
}

/** A field's value as shown: weights in the Display Unit, rounded when converted. */
export function shownValue(values: SetValues, field: SetField, displayUnit: WeightUnit): number | null {
  if (field === 'load') return values.load && displayValue(values.load, displayUnit);
  return values[field];
}

export function unitLabel(field: SetField, displayUnit: WeightUnit): string {
  if (field === 'load') return displayUnit;
  if (field === 'reps') return 'reps';
  return 'seconds';
}

/** A Set in one line, e.g. "100 kg × 5", "+20 kg × 8", "12 reps" or "0:45". */
export function describeSet(kind: ExerciseKind, values: SetValues, displayUnit: WeightUnit): string {
  const reps = values.reps ?? '—';
  const load = values.load ? `${displayValue(values.load, displayUnit)} ${displayUnit}` : `— ${displayUnit}`;
  switch (kind) {
    case 'weightReps':
      return `${load} × ${reps}`;
    case 'weightedBodyweight':
      return `+${load} × ${reps}`;
    case 'bodyweightReps':
      return `${reps} reps`;
    case 'duration':
      return values.durationSeconds === null ? '—' : formatDuration(values.durationSeconds);
  }
}
