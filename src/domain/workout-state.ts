/**
 * Where a Workout is in its lifecycle: the Active Workout, a finished Workout, or a finished
 * Workout that is Being Edited (open in the editor, with Sets not yet saved).
 *
 * Active → Finished ⇄ Being Edited. Being Edited is never stored: a finished Workout gains
 * incomplete Sets only in the editor, so it is derived from them.
 */
export type WorkoutState = 'active' | 'finished' | 'beingEdited';

/** A time as stored (a Date) or as written in a Backup (an ISO string). */
type Moment = Date | string;

type StateSet = { completedAt: Moment | null };
type LoadedWorkout = { finishedAt: Moment | null; exercises: readonly { sets: readonly StateSet[] }[] };

/**
 * Whether the Workout is finished (perhaps Being Edited) rather than Active. Needs only the
 * Workout itself, not its Sets.
 */
export function isFinished<W extends { finishedAt: Moment | null }>(
  workout: W,
): workout is W & { finishedAt: NonNullable<W['finishedAt']> } {
  return workout.finishedAt !== null;
}

export function isCompleted(set: StateSet): boolean {
  return set.completedAt !== null;
}

/** The completed Sets, in order: what counts toward history and progress. */
export function completedSets<S extends StateSet>(sets: readonly S[]): S[] {
  return sets.filter(isCompleted);
}

/** Where the Workout's first incomplete Set is, or null when every Set is completed. */
export function firstIncompleteSet(workout: LoadedWorkout): { exerciseIndex: number; setIndex: number } | null {
  for (const [exerciseIndex, exercise] of workout.exercises.entries()) {
    const setIndex = exercise.sets.findIndex((set) => !isCompleted(set));
    if (setIndex !== -1) return { exerciseIndex, setIndex };
  }
  return null;
}

/** The state of a Workout, from its finished time and the Sets of each of its Exercises. */
export function workoutState(workout: LoadedWorkout): WorkoutState {
  if (!isFinished(workout)) return 'active';
  return firstIncompleteSet(workout) ? 'beingEdited' : 'finished';
}
