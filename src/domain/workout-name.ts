/** The name of a Workout started without a Routine, from the time of day it started. */
export function defaultWorkoutName(startedAt: Date): string {
  const hour = startedAt.getHours();
  if (hour >= 5 && hour < 12) return 'Morning Workout';
  if (hour >= 12 && hour < 17) return 'Afternoon Workout';
  if (hour >= 17 && hour < 22) return 'Evening Workout';
  return 'Night Workout';
}
