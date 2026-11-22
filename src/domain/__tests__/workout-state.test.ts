import { workoutState } from '../workout-state';

const finished = new Date('2026-03-01T11:00:00Z');
const completed = { completedAt: new Date('2026-03-01T10:30:00Z') };
const incomplete = { completedAt: null };

describe('workoutState', () => {
  it.each([
    ['an unfinished Workout with no Sets', 'active', null, []],
    ['an unfinished Workout with Sets still to do', 'active', null, [completed, incomplete]],
    ['an unfinished Workout with every Set completed', 'active', null, [completed]],
    ['a finished Workout with every Set completed', 'finished', finished, [completed, completed]],
    ['a finished Workout with no Sets', 'finished', finished, []],
    ['a finished Workout with an incomplete Set', 'beingEdited', finished, [completed, incomplete]],
    ['a finished Workout with only incomplete Sets', 'beingEdited', finished, [incomplete]],
  ] as const)('%s is %s', (_, expected, finishedAt, sets) => {
    expect(workoutState({ finishedAt, exercises: [{ sets }] })).toBe(expected);
  });
});
