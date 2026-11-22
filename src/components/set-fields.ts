import type { SetValues } from '@/db/set-values';
import type { ExerciseKind } from '@/domain/exercise';
import { displayValue, type Weight, type WeightUnit } from '@/domain/weight';

export type SetField = 'load' | 'reps' | 'durationSeconds';

export type FieldSpec = { field: SetField; label: string; integer: boolean };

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

function stepFor(field: SetField, unit: WeightUnit): number {
  if (field === 'load') return unit === 'kg' ? 2.5 : 5;
  if (field === 'durationSeconds') return 5;
  return 1;
}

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

// External: floating-point maths leaves noise such as 102.49999 after stepping.
function round(n: number): number {
  return Math.round(n * 100) / 100;
}

export function shownValue(values: SetValues, field: SetField, displayUnit: WeightUnit): number | null {
  if (field === 'load') return values.load && displayValue(values.load, displayUnit);
  return values[field];
}

export function unitLabel(field: SetField, displayUnit: WeightUnit): string {
  if (field === 'load') return displayUnit;
  if (field === 'reps') return 'reps';
  return 'seconds';
}
