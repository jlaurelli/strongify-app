import { structureChanged } from '../routine-structure';

const routine = [
  { exerciseId: 'bench', setCount: 3 },
  { exerciseId: 'row', setCount: 3 },
];

describe('structureChanged', () => {
  it('is false for the same Exercises, order and Set counts', () => {
    expect(structureChanged(routine, [...routine])).toBe(false);
  });

  it.each([
    ['an Exercise added', [...routine, { exerciseId: 'curl', setCount: 3 }]],
    ['an Exercise removed', routine.slice(0, 1)],
    ['Exercises reordered', [...routine].reverse()],
    ['an Exercise swapped', [routine[0], { exerciseId: 'pulldown', setCount: 3 }]],
    ['a Set added', [routine[0], { exerciseId: 'row', setCount: 4 }]],
  ])('is true with %s', (_, workout) => {
    expect(structureChanged(routine, workout)).toBe(true);
  });
});
