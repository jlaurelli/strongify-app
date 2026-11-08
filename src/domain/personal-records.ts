import { estimated1RMKg } from './estimated-1rm';
import type { ExerciseKind, LoggedSet, PerformanceByKind } from './exercise';
import { toKg, type Weight } from './weight';

export type PersonalRecord =
  | { type: 'heaviestWeight'; weight: Weight; reps: number }
  | { type: 'bestEstimated1RM'; estimatedKg: number; weight: Weight; reps: number }
  | { type: 'mostRepsAtWeight'; weight: Weight; reps: number }
  | { type: 'mostReps'; reps: number }
  | { type: 'heaviestAddedLoad'; addedLoad: Weight; reps: number }
  | { type: 'mostRepsAtAddedLoad'; addedLoad: Weight; reps: number }
  | { type: 'longestHold'; durationSeconds: number };

type Candidate = { key: string; score: number; record: PersonalRecord };

/** The current Personal Records for an Exercise, from all its logged Sets. */
export function personalRecords<K extends ExerciseKind>(
  kind: K,
  sets: readonly LoggedSet<K>[],
): PersonalRecord[] {
  return [...bestByKey(kind, sets).values()].map((c) => c.record);
}

/**
 * Personal Records set by a Workout: those where a Workout Set strictly beats
 * everything in `history`. The first time an Exercise is done, its overall
 * records all count as new; a per-weight record only counts once that exact
 * weight has been lifted before.
 */
export function newPersonalRecords<K extends ExerciseKind>(
  kind: K,
  history: readonly LoggedSet<K>[],
  workout: readonly LoggedSet<K>[],
): PersonalRecord[] {
  const before = bestByKey(kind, history);
  const after = bestByKey(kind, workout);
  const firstTime = before.size === 0;
  const result: PersonalRecord[] = [];
  for (const [key, candidate] of after) {
    const previous = before.get(key);
    const isNew = previous
      ? candidate.score > previous.score
      : firstTime && !PER_WEIGHT_RECORDS.has(candidate.record.type);
    if (isNew) result.push(candidate.record);
  }
  return result;
}

const PER_WEIGHT_RECORDS: ReadonlySet<PersonalRecord['type']> = new Set([
  'mostRepsAtWeight',
  'mostRepsAtAddedLoad',
]);

/** Best candidate per record key; ties keep the earliest Set. */
function bestByKey<K extends ExerciseKind>(
  kind: K,
  sets: readonly LoggedSet<K>[],
): Map<string, Candidate> {
  const best = new Map<string, Candidate>();
  for (const set of sets) {
    if (set.isWarmUp) continue;
    for (const candidate of candidatesFor(kind, set)) {
      const current = best.get(candidate.key);
      if (!current || candidate.score > current.score) best.set(candidate.key, candidate);
    }
  }
  return best;
}

function candidatesFor<K extends ExerciseKind>(kind: K, set: LoggedSet<K>): Candidate[] {
  switch (kind) {
    case 'weightReps': {
      const { weight, reps } = set as unknown as PerformanceByKind['weightReps'];
      const candidates: Candidate[] = [
        { key: 'heaviestWeight', score: toKg(weight), record: { type: 'heaviestWeight', weight, reps } },
        {
          key: `mostRepsAtWeight:${massKey(weight)}`,
          score: reps,
          record: { type: 'mostRepsAtWeight', weight, reps },
        },
      ];
      const estimatedKg = estimated1RMKg(weight, reps);
      if (estimatedKg !== null) {
        candidates.push({
          key: 'bestEstimated1RM',
          score: estimatedKg,
          record: { type: 'bestEstimated1RM', estimatedKg, weight, reps },
        });
      }
      return candidates;
    }
    case 'bodyweightReps': {
      const { reps } = set as unknown as PerformanceByKind['bodyweightReps'];
      return [{ key: 'mostReps', score: reps, record: { type: 'mostReps', reps } }];
    }
    case 'weightedBodyweight': {
      const { addedLoad, reps } = set as unknown as PerformanceByKind['weightedBodyweight'];
      return [
        {
          key: 'heaviestAddedLoad',
          score: toKg(addedLoad),
          record: { type: 'heaviestAddedLoad', addedLoad, reps },
        },
        {
          key: `mostRepsAtAddedLoad:${massKey(addedLoad)}`,
          score: reps,
          record: { type: 'mostRepsAtAddedLoad', addedLoad, reps },
        },
      ];
    }
    case 'duration': {
      const { durationSeconds } = set as unknown as PerformanceByKind['duration'];
      return [
        { key: 'longestHold', score: durationSeconds, record: { type: 'longestHold', durationSeconds } },
      ];
    }
    default:
      throw new Error(`Unknown exercise kind: ${kind satisfies never}`);
  }
}

/** Identifies an exact mass to the gram, so equal masses entered in different units match. */
function massKey(weight: Weight): number {
  return Math.round(toKg(weight) * 1000);
}
