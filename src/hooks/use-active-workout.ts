import { useRead } from '@/components/database-provider';
import type { Database, SetRow } from '@/db/database';
import { partialPerformance, valuesFromPerformance, valuesOf, type SetValues } from '@/db/set-values';
import { getSettings } from '@/db/settings';
import { findWorkout, getActiveWorkout, previousSets, type WorkoutDetail, type WorkoutExerciseDetail } from '@/db/workouts';
import type { WeightUnit } from '@/domain/weight';
import { placeholderFor } from '@/domain/placeholder';

export type ActiveSet = SetRow & {
  /** What was logged for this Set last time, if anything. */
  previous: SetValues | null;
  /** What completing the Set as it stands would log: its own values, falling back to Previous. */
  placeholder: SetValues;
};

export type ActiveWorkoutExercise = Omit<WorkoutExerciseDetail, 'sets'> & { sets: ActiveSet[] };

export type ActiveWorkoutView = Omit<WorkoutDetail, 'exercises'> & {
  exercises: ActiveWorkoutExercise[];
  displayUnit: WeightUnit;
};

/** The Active Workout with Previous and the Placeholder worked out for every Set; null if none. */
export function useActiveWorkout(): ActiveWorkoutView | null {
  return useRead(readActiveWorkout);
}

/**
 * Any Workout, active or finished, worked out the same way for the editor; null if it doesn't
 * exist. A finished Workout's Previous comes from the Workouts before it.
 */
export function useWorkoutView(id: string): ActiveWorkoutView | null {
  return useRead((db) => {
    const workout = findWorkout(db, id);
    return workout && workoutView(db, workout);
  });
}

function readActiveWorkout(db: Database): ActiveWorkoutView | null {
  const workout = getActiveWorkout(db);
  return workout && workoutView(db, workout);
}

function workoutView(db: Database, workout: WorkoutDetail): ActiveWorkoutView {
  return {
    ...workout,
    displayUnit: getSettings(db).displayUnit,
    exercises: workout.exercises.map((workoutExercise) => {
      const previous = previousSets(db, workoutExercise.id);
      const { kind } = workoutExercise.exercise;
      return {
        ...workoutExercise,
        sets: workoutExercise.sets.map((set) => {
          const last = previous[set.position] ?? null;
          const placeholder = placeholderFor(partialPerformance(kind, valuesOf(set)), last ?? undefined);
          return {
            ...set,
            previous: last && valuesFromPerformance(kind, last),
            placeholder: valuesFromPerformance(kind, placeholder),
          };
        }),
      };
    }),
  };
}
