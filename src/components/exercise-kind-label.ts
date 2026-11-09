import type { ExerciseKind } from '@/domain/exercise';

/** How each Exercise Kind is named on screen. */
export const EXERCISE_KIND_LABELS: Record<ExerciseKind, string> = {
  weightReps: 'Weight × reps',
  bodyweightReps: 'Bodyweight × reps',
  weightedBodyweight: 'Weighted bodyweight',
  duration: 'Duration',
};
