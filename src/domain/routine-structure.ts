export type Structure = readonly { exerciseId: string; setCount: number }[];

export function structureChanged(routine: Structure, workout: Structure): boolean {
  return (
    routine.length !== workout.length ||
    routine.some((routineExercise, i) => routineExercise.exerciseId !== workout[i].exerciseId || routineExercise.setCount !== workout[i].setCount)
  );
}
