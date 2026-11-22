import type { ExerciseKind } from '@/domain/exercise';

export const EXERCISE_KIND_LABELS: Record<ExerciseKind, string> = {
  weightReps: 'Weight × reps',
  bodyweightReps: 'Bodyweight × reps',
  weightedBodyweight: 'Weighted bodyweight',
  duration: 'Duration',
};
