/**
 * Where a Workout is in its lifecycle: the Active Workout, a finished Workout, or a finished
 * Workout that is Being Edited (open in the editor, with Sets not yet saved).
 *
 * Active → Finished ⇄ Being Edited. Being Edited is never stored: a finished Workout gains
 * incomplete Sets only in the editor, so it is derived from them.
 */
export type WorkoutState = 'active' | 'finished' | 'beingEdited';

/** The state of a Workout, from its finished time and every one of its Sets. */
export function workoutState(
  workout: { finishedAt: Date | null },
  sets: readonly { completedAt: Date | null }[],
): WorkoutState {
  if (workout.finishedAt === null) return 'active';
  return sets.some((set) => set.completedAt === null) ? 'beingEdited' : 'finished';
}
