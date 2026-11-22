/** @jest-environment node */
import { RuleViolation } from '../errors';
import {
  createExercise,
  findExercise,
  getExercise,
  listExercises,
  removeExercise,
  unarchiveExercise,
  updateExercise,
} from '../exercises';
import * as schema from '../schema';
import { syncBuiltIns } from '../seed';
import { createSeededTestDatabase } from '../testing/test-database';
import { addExerciseToWorkout, startWorkout } from '../workouts';

const violation = (code: string) => expect.objectContaining({ name: 'RuleViolation', code });

describe('exercises', () => {
  it('creates a custom Exercise with a trimmed name', () => {
    const db = createSeededTestDatabase();
    const id = createExercise(db, { name: '  Zercher Squat ', kind: 'weightReps' });
    expect(getExercise(db, id)).toMatchObject({ name: 'Zercher Squat', builtIn: false, customised: false });
  });

  it('finds an Exercise by id, or nothing once it is deleted', () => {
    const db = createSeededTestDatabase();
    const id = createExercise(db, { name: 'Zercher Squat', kind: 'weightReps' });
    expect(findExercise(db, id)).toMatchObject({ name: 'Zercher Squat' });
    removeExercise(db, id);
    expect(findExercise(db, id)).toBeNull();
  });

  it('rejects empty and duplicate names', () => {
    const db = createSeededTestDatabase();
    expect(() => createExercise(db, { name: '  ', kind: 'weightReps' })).toThrow(RuleViolation);
    expect(() => createExercise(db, { name: 'plank', kind: 'duration' })).toThrow(violation('exerciseNameTaken'));
  });

  it('marks an edited built-in as Customised, so the catalog sync leaves it alone', () => {
    const db = createSeededTestDatabase();
    updateExercise(db, 'bench-press-barbell', { name: 'Bench' });
    syncBuiltIns(db);
    expect(getExercise(db, 'bench-press-barbell')).toMatchObject({ name: 'Bench', customised: true });
  });

  it('lets an unused Exercise change kind, but not one already in use', () => {
    const db = createSeededTestDatabase();
    const id = createExercise(db, { name: 'Sled Push', kind: 'weightReps' });
    updateExercise(db, id, { kind: 'duration' });
    expect(getExercise(db, id).kind).toBe('duration');

    const workoutId = startWorkout(db, { now: new Date() });
    addExerciseToWorkout(db, workoutId, id);
    expect(() => updateExercise(db, id, { kind: 'weightReps' })).toThrow(violation('exerciseKindLocked'));
  });

  it('deletes an unused custom Exercise but Archives built-ins and anything with history', () => {
    const db = createSeededTestDatabase();
    const unused = createExercise(db, { name: 'Unused', kind: 'weightReps' });
    const used = createExercise(db, { name: 'Used', kind: 'weightReps' });
    addExerciseToWorkout(db, startWorkout(db, { now: new Date() }), used);

    expect(removeExercise(db, unused)).toBe('deleted');
    expect(removeExercise(db, used)).toBe('archived');
    expect(removeExercise(db, 'plank')).toBe('archived');
    expect(getExercise(db, 'plank')).toMatchObject({ archived: true, customised: true });
    expect(listExercises(db).map((e) => e.id)).not.toContain('plank');
    expect(listExercises(db, { includeArchived: true }).map((e) => e.id)).toContain('plank');
  });

  it('leaves an Archived custom Exercise not Customised', () => {
    const db = createSeededTestDatabase();
    const id = createExercise(db, { name: 'Used', kind: 'weightReps' });
    addExerciseToWorkout(db, startWorkout(db, { now: new Date() }), id);
    removeExercise(db, id);
    expect(getExercise(db, id)).toMatchObject({ builtIn: false, archived: true, customised: false });
  });

  it('keeps an unarchived built-in Customised, so an app update still leaves it alone', () => {
    const db = createSeededTestDatabase();
    removeExercise(db, 'plank');
    unarchiveExercise(db, 'plank');
    syncBuiltIns(db);
    expect(getExercise(db, 'plank')).toMatchObject({ builtIn: true, archived: false, customised: true });
  });

  it('leaves an edited custom Exercise not Customised, even one stored as Customised by an older version', () => {
    const db = createSeededTestDatabase();
    db.insert(schema.exercises).values({ id: 'zercher', name: 'Zercher Squat', kind: 'weightReps', customised: true }).run();
    updateExercise(db, 'zercher', { restSeconds: 90 });
    expect(getExercise(db, 'zercher')).toMatchObject({ builtIn: false, customised: false });
  });

  it('refuses a change that would leave an Exercise with an invalid Customised state', () => {
    const db = createSeededTestDatabase();
    db.insert(schema.exercises)
      .values({ id: 'zercher', name: 'Zercher Squat', kind: 'weightReps', customised: true, archived: true })
      .run();
    expect(() => unarchiveExercise(db, 'zercher')).toThrow(violation('invalidCustomisedState'));
    expect(getExercise(db, 'zercher')).toMatchObject({ archived: true });
  });

  it('refuses to unarchive an Exercise whose name has since been reused', () => {
    const db = createSeededTestDatabase();
    removeExercise(db, 'plank');
    createExercise(db, { name: 'Plank', kind: 'duration' });
    expect(() => unarchiveExercise(db, 'plank')).toThrow(violation('exerciseNameTaken'));
  });
});
