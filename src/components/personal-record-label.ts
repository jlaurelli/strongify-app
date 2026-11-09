import { formatDuration } from '@/domain/duration';
import type { PersonalRecord } from '@/domain/personal-records';
import { displayValue, type Weight, type WeightUnit } from '@/domain/weight';

/** A Personal Record in one line, in the Display Unit, e.g. "Heaviest weight: 105 kg × 5". */
export function personalRecordLabel(record: PersonalRecord, displayUnit: WeightUnit): string {
  const weight = (w: Weight) => `${displayValue(w, displayUnit)} ${displayUnit}`;
  switch (record.type) {
    case 'heaviestWeight':
      return `Heaviest weight: ${weight(record.weight)} × ${record.reps}`;
    case 'bestEstimated1RM':
      return `Best Estimated 1RM: ${estimated(record.estimatedKg, displayUnit)} ${displayUnit}`;
    case 'mostRepsAtWeight':
      return `Most reps at ${weight(record.weight)}: ${record.reps}`;
    case 'mostReps':
      return `Most reps: ${record.reps}`;
    case 'heaviestAddedLoad':
      return `Heaviest Added Load: +${weight(record.addedLoad)} × ${record.reps}`;
    case 'mostRepsAtAddedLoad':
      return `Most reps at +${weight(record.addedLoad)}: ${record.reps}`;
    case 'longestHold':
      return `Longest hold: ${formatDuration(record.durationSeconds)}`;
  }
}

/** An Estimated 1RM is never as entered, so it is always rounded like a converted weight. */
function estimated(kg: number, displayUnit: WeightUnit): number {
  return displayUnit === 'kg' ? Math.round(kg * 2) / 2 : displayValue({ value: kg, unit: 'kg' }, 'lb');
}
