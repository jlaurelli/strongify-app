import type { Database } from '../database';
import { getSettings, updateSettings } from '../settings';
import { addExerciseToWorkout, addSet, completeSet, getWorkout, logPastWorkout, saveWorkoutEdits, updateSet } from '../workouts';
import type { WeightUnit } from '@/domain/weight';

export type LoggedSetInput = {
  load?: number;
  unit?: WeightUnit;
  reps?: number;
  durationSeconds?: number;
  isWarmUp?: boolean;
  completedAt?: Date;
};

export type FinishedWorkoutInput = {
  name?: string;
  routineId?: string;
  startedAt: Date;
  finishedAt?: Date;
  routineSets?: (exerciseIndex: number, setIndex: number) => LoggedSetInput;
  exercises?: { exerciseId: string; sets: LoggedSetInput[] }[];
};

const ONE_HOUR = 3600_000;

export function logFinishedWorkout(
  db: Database,
  { name, routineId, startedAt, finishedAt = new Date(startedAt.getTime() + ONE_HOUR), routineSets, exercises = [] }: FinishedWorkoutInput,
): string {
  const workoutId = logPastWorkout(db, { name, routineId, startedAt, finishedAt });
  const displayUnit = getSettings(db).displayUnit;
  const log = (setId: string, { unit = displayUnit, completedAt = startedAt, ...values }: LoggedSetInput) => {
    updateSettings(db, { displayUnit: unit });
    updateSet(db, setId, values);
    completeSet(db, setId, completedAt);
  };

  if (routineSets) {
    getWorkout(db, workoutId).exercises.forEach(({ sets }, e) => sets.forEach((set, s) => log(set.id, routineSets(e, s))));
  }
  for (const { exerciseId, sets } of exercises) {
    const workoutExerciseId = addExerciseToWorkout(db, workoutId, exerciseId);
    const firstSetId = getWorkout(db, workoutId).exercises.at(-1)!.sets[0].id;
    sets.forEach((set, i) => log(i === 0 ? firstSetId : addSet(db, workoutExerciseId), set));
  }

  updateSettings(db, { displayUnit });
  saveWorkoutEdits(db, workoutId);
  return workoutId;
}
