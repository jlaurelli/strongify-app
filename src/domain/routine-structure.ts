/** The shape of a Routine or Workout: which Exercises, in what order, with how many Sets. */
export type Structure = readonly { exerciseId: string; setCount: number }[];

/**
 * Whether a Workout's structure differs from its Routine's, which is when the
 * lifter is asked whether to update the Routine. Weights and reps never count.
 */
export function structureChanged(routine: Structure, workout: Structure): boolean {
  return (
    routine.length !== workout.length ||
    routine.some((routineExercise, i) => routineExercise.exerciseId !== workout[i].exerciseId || routineExercise.setCount !== workout[i].setCount)
  );
}
