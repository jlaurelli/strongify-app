/** @jest-environment node */
import { eq } from 'drizzle-orm';

import * as schema from '../schema';
import { syncBuiltIns } from '../seed';
import { createTestDatabase } from '../testing/test-database';

function seeded() {
  const db = createTestDatabase();
  syncBuiltIns(db);
  return db;
}

describe('schema constraints', () => {
  it('rejects a second active Exercise with the same name, ignoring case and spacing', () => {
    const db = seeded();
    expect(() =>
      db.insert(schema.exercises).values({ id: 'x', name: ' bench press (barbell)', kind: 'weightReps' }).run(),
    ).toThrow(/UNIQUE/);
  });

  it('allows reusing the name of an Archived Exercise', () => {
    const db = seeded();
    db.update(schema.exercises).set({ archived: true }).where(eq(schema.exercises.id, 'plank')).run();
    expect(() => db.insert(schema.exercises).values({ id: 'x', name: 'Plank', kind: 'duration' }).run()).not.toThrow();
  });

  it('allows only one Active Workout', () => {
    const db = seeded();
    const now = new Date();
    db.insert(schema.workouts).values({ id: 'a', name: 'Push', startedAt: now }).run();
    expect(() => db.insert(schema.workouts).values({ id: 'b', name: 'Pull', startedAt: now }).run()).toThrow(/UNIQUE/);

    db.update(schema.workouts).set({ finishedAt: now }).where(eq(schema.workouts.id, 'a')).run();
    expect(() => db.insert(schema.workouts).values({ id: 'b', name: 'Pull', startedAt: now }).run()).not.toThrow();
  });

  it('keeps logged history when a Routine is deleted', () => {
    const db = seeded();
    db.insert(schema.workouts).values({ id: 'w', name: 'Push', routineId: 'push', startedAt: new Date(), finishedAt: new Date() }).run();
    db.delete(schema.routines).where(eq(schema.routines.id, 'push')).run();
    expect(db.select().from(schema.workouts).where(eq(schema.workouts.id, 'w')).get()?.routineId).toBeNull();
  });

  it('refuses to delete an Exercise that has logged Sets', () => {
    const db = seeded();
    db.insert(schema.workouts).values({ id: 'w', name: 'Push', startedAt: new Date(), finishedAt: new Date() }).run();
    db.insert(schema.workoutExercises).values({ id: 'we', workoutId: 'w', exerciseId: 'dip', position: 0 }).run();
    expect(() => db.delete(schema.exercises).where(eq(schema.exercises.id, 'dip')).run()).toThrow(/FOREIGN KEY/);
  });

  it('round-trips a Set exactly as entered', () => {
    const db = seeded();
    db.insert(schema.workouts).values({ id: 'w', name: 'Push', startedAt: new Date() }).run();
    db.insert(schema.workoutExercises).values({ id: 'we', workoutId: 'w', exerciseId: 'bench-press-barbell', position: 0 }).run();
    db.insert(schema.sets).values({ id: 's', workoutExerciseId: 'we', position: 0, loadValue: 102.25, loadUnit: 'kg', reps: 5 }).run();
    expect(db.select().from(schema.sets).get()).toMatchObject({ loadValue: 102.25, loadUnit: 'kg', reps: 5, isWarmUp: false, completedAt: null });
  });
});
