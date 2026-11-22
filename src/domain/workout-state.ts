export type WorkoutState = 'active' | 'finished' | 'beingEdited';

type Moment = Date | string;

type StateSet = { completedAt: Moment | null };
type LoadedWorkout = { finishedAt: Moment | null; exercises: readonly { sets: readonly StateSet[] }[] };

export function isFinished<W extends { finishedAt: Moment | null }>(
  workout: W,
): workout is W & { finishedAt: NonNullable<W['finishedAt']> } {
  return workout.finishedAt !== null;
}

export function isCompleted(set: StateSet): boolean {
  return set.completedAt !== null;
}

export function completedSets<S extends StateSet>(sets: readonly S[]): S[] {
  return sets.filter(isCompleted);
}

export function firstIncompleteSet(workout: LoadedWorkout): { exerciseIndex: number; setIndex: number } | null {
  for (const [exerciseIndex, exercise] of workout.exercises.entries()) {
    const setIndex = exercise.sets.findIndex((set) => !isCompleted(set));
    if (setIndex !== -1) return { exerciseIndex, setIndex };
  }
  return null;
}

export function workoutState(workout: LoadedWorkout): WorkoutState {
  if (!isFinished(workout)) return 'active';
  return firstIncompleteSet(workout) ? 'beingEdited' : 'finished';
}
