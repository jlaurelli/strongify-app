import { defaultWorkoutName } from '../workout-name';

describe('defaultWorkoutName', () => {
  it.each([
    [4, 'Night Workout'],
    [5, 'Morning Workout'],
    [11, 'Morning Workout'],
    [12, 'Afternoon Workout'],
    [17, 'Evening Workout'],
    [22, 'Night Workout'],
  ])('names a Workout started at %i:00 "%s"', (hour, name) => {
    expect(defaultWorkoutName(new Date(2026, 10, 1, hour))).toBe(name);
  });
});
