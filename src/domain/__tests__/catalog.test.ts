import { BUILT_IN_EXERCISES, BUILT_IN_ROUTINES } from '../catalog';

describe('built-in catalog', () => {
  it('has unique Exercise IDs and names (ignoring case)', () => {
    const ids = BUILT_IN_EXERCISES.map((e) => e.id);
    const names = BUILT_IN_EXERCISES.map((e) => e.name.toLowerCase());
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(names).size).toBe(names.length);
  });

  it('only references built-in Exercises from Routines', () => {
    const ids = new Set(BUILT_IN_EXERCISES.map((e) => e.id));
    for (const routine of BUILT_IN_ROUTINES) {
      for (const { exerciseId } of routine.exercises) expect(ids).toContain(exerciseId);
    }
  });

  it('matches the reviewed catalog', () => {
    expect(BUILT_IN_EXERCISES).toHaveLength(74);
    expect(BUILT_IN_ROUTINES.map((r) => r.name)).toEqual(['Push', 'Pull', 'Legs', 'Full Body']);
  });
});
