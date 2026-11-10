import type { SetValues } from '@/db/set-values';
import { formatDuration } from '@/domain/duration';
import type { ExerciseKind } from '@/domain/exercise';
import { displayValue, type Weight, type WeightUnit } from '@/domain/weight';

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

/** How far one tap of − or + moves a field; a weight moves by its own unit's step. */
function stepFor(field: SetField, unit: WeightUnit): number {
  if (field === 'load') return unit === 'kg' ? 2.5 : 5;
  if (field === 'durationSeconds') return 5;
  return 1;
}

/**
 * A field after one tap of − (`sign` -1) or + (1). A weight that is already there steps in its
 * own unit from its exact value, so it is never converted or rounded (ADR 0002); an empty
 * weight starts from 0 in the Display Unit.
 */
export function steppedValue(
  values: SetValues,
  field: SetField,
  sign: 1 | -1,
  displayUnit: WeightUnit,
): number | Weight {
  const move = (from: number, unit: WeightUnit) => Math.max(0, round(from + sign * stepFor(field, unit)));
  if (field === 'load') {
    return values.load
      ? { value: move(values.load.value, values.load.unit), unit: values.load.unit }
      : move(0, displayUnit);
  }
  return move(values[field] ?? 0, displayUnit);
}

/** Avoids floating-point noise such as 102.49999 after stepping. */
function round(n: number): number {
  return Math.round(n * 100) / 100;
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
