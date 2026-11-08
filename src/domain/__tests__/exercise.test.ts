import { isExerciseNameAvailable, type Exercise } from '../exercise';

const bench: Exercise = {
  id: 'bench-press-barbell',
  name: 'Bench Press (Barbell)',
  kind: 'weightReps',
  builtIn: true,
  archived: false,
};

describe('isExerciseNameAvailable', () => {
  it('rejects a name already used by an active Exercise, ignoring case and spacing', () => {
    expect(isExerciseNameAvailable('  bench press (barbell) ', [bench])).toBe(false);
  });

  it('allows reusing the name of an Archived Exercise', () => {
    expect(isExerciseNameAvailable('Bench Press (Barbell)', [{ ...bench, archived: true }])).toBe(true);
  });

  it('allows an Exercise to keep its own name when renamed', () => {
    expect(isExerciseNameAvailable('Bench Press (Barbell)', [bench], bench.id)).toBe(true);
  });

  it('rejects an empty name', () => {
    expect(isExerciseNameAvailable('   ', [])).toBe(false);
  });
});
