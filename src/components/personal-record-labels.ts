import type { ExerciseKind } from '@/domain/exercise';

type OverallRecord = 'heaviestWeight' | 'bestEstimated1RM' | 'heaviestAddedLoad' | 'mostReps' | 'longestHold';

/** What each overall Personal Record is called, in the records list and on its chart. */
export const PERSONAL_RECORD_LABELS: Record<OverallRecord, string> = {
  heaviestWeight: 'Heaviest weight',
  bestEstimated1RM: 'Best Estimated 1RM',
  heaviestAddedLoad: 'Heaviest Added Load',
  mostReps: 'Most reps',
  longestHold: 'Longest hold',
};

/** The Personal Record that each Exercise Kind's best-performance chart follows over time. */
export const BEST_PERFORMANCE_RECORD: Record<ExerciseKind, OverallRecord> = {
  weightReps: 'heaviestWeight',
  weightedBodyweight: 'heaviestAddedLoad',
  bodyweightReps: 'mostReps',
  duration: 'longestHold',
};
