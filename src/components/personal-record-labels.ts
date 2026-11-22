import type { ExerciseKind } from '@/domain/exercise';

type OverallRecord = 'heaviestWeight' | 'bestEstimated1RM' | 'heaviestAddedLoad' | 'mostReps' | 'longestHold';

export const PERSONAL_RECORD_LABELS: Record<OverallRecord, string> = {
  heaviestWeight: 'Heaviest weight',
  bestEstimated1RM: 'Best Estimated 1RM',
  heaviestAddedLoad: 'Heaviest Added Load',
  mostReps: 'Most reps',
  longestHold: 'Longest hold',
};

export const BEST_PERFORMANCE_RECORD: Record<ExerciseKind, OverallRecord> = {
  weightReps: 'heaviestWeight',
  weightedBodyweight: 'heaviestAddedLoad',
  bodyweightReps: 'mostReps',
  duration: 'longestHold',
};
