/** @jest-environment node */
import { count, eq } from 'drizzle-orm';
import type { SQLiteTable } from 'drizzle-orm/sqlite-core';

import { BUILT_IN_EXERCISES, BUILT_IN_ROUTINES } from '@/domain/catalog';

import { getExercise } from '../exercises';
import { getRoutine } from '../routines';
import * as schema from '../schema';
import { syncBuiltIns } from '../seed';
import { createTestDatabase } from '../testing/test-database';

const countOf = (db: ReturnType<typeof createTestDatabase>, table: SQLiteTable) =>
  db.select({ n: count() }).from(table).get()!.n;

describe('syncBuiltIns', () => {
  it('creates the settings row with the agreed defaults', () => {
    const db = createTestDatabase();
    syncBuiltIns(db);
    expect(db.select().from(schema.settings).get()).toEqual({
      id: 1,
      displayUnit: 'kg',
      theme: 'dark',
      defaultRestSeconds: 180,
    });
  });

  it('loads the whole built-in catalog', () => {
    const db = createTestDatabase();
    syncBuiltIns(db);
    expect(countOf(db, schema.exercises)).toBe(BUILT_IN_EXERCISES.length);
    expect(countOf(db, schema.routines)).toBe(BUILT_IN_ROUTINES.length);
    const push = db.query.routineExercises.findMany({ where: eq(schema.routineExercises.routineId, 'push') }).sync();
    expect(push).toHaveLength(5);
    expect(countOf(db, schema.targetSets)).toBe(4 * 5 * 3);
  });

  it('is safe to run on every launch', () => {
    const db = createTestDatabase();
    syncBuiltIns(db);
    syncBuiltIns(db);
    expect(countOf(db, schema.exercises)).toBe(BUILT_IN_EXERCISES.length);
    expect(countOf(db, schema.targetSets)).toBe(4 * 5 * 3);
    expect(countOf(db, schema.settings)).toBe(1);
  });

  it('never touches a built-in the lifter has customised', () => {
    const db = createTestDatabase();
    syncBuiltIns(db);
    db.update(schema.exercises)
      .set({ name: 'Bench', customised: true })
      .where(eq(schema.exercises.id, 'bench-press-barbell'))
      .run();
    db.update(schema.routines).set({ customised: true }).where(eq(schema.routines.id, 'push')).run();
    db.delete(schema.routineExercises).where(eq(schema.routineExercises.id, 'push/4')).run();

    syncBuiltIns(db);

    expect(db.select().from(schema.exercises).where(eq(schema.exercises.id, 'bench-press-barbell')).get()?.name).toBe(
      'Bench',
    );
    expect(db.select().from(schema.routineExercises).where(eq(schema.routineExercises.routineId, 'push')).all()).toHaveLength(4);
  });

  it('applies fixes to uncustomised built-ins', () => {
    const db = createTestDatabase();
    syncBuiltIns(db);
    db.update(schema.exercises).set({ name: 'Bench Pres (Barbell)' }).where(eq(schema.exercises.id, 'bench-press-barbell')).run();
    db.delete(schema.targetSets).where(eq(schema.targetSets.id, 'push/0/2')).run();

    syncBuiltIns(db);

    expect(db.select().from(schema.exercises).where(eq(schema.exercises.id, 'bench-press-barbell')).get()?.name).toBe(
      'Bench Press (Barbell)',
    );
    expect(db.select().from(schema.targetSets).where(eq(schema.targetSets.id, 'push/0/2')).get()).toBeDefined();
  });

  it('skips a new built-in whose name clashes with a custom Exercise, and Routines that need it', () => {
    const db = createTestDatabase();
    db.insert(schema.exercises).values({ id: 'my-plank', name: 'plank', kind: 'duration' }).run();

    syncBuiltIns(db);

    expect(db.select().from(schema.exercises).where(eq(schema.exercises.id, 'plank')).get()).toBeUndefined();
    expect(db.select().from(schema.routines).where(eq(schema.routines.id, 'full-body')).get()).toBeUndefined();
    expect(countOf(db, schema.routines)).toBe(BUILT_IN_ROUTINES.length - 1);

    db.update(schema.exercises).set({ archived: true }).where(eq(schema.exercises.id, 'my-plank')).run();
    syncBuiltIns(db);

    expect(db.select().from(schema.exercises).where(eq(schema.exercises.id, 'plank')).get()).toBeDefined();
    expect(db.select().from(schema.routines).where(eq(schema.routines.id, 'full-body')).get()).toBeDefined();
  });

  it('clears Customised on custom Exercises and Routines left over from before only built-ins could be Customised', () => {
    const db = createTestDatabase();
    syncBuiltIns(db);
    db.insert(schema.exercises).values({ id: 'zercher', name: 'Zercher Squat', kind: 'weightReps', customised: true }).run();
    db.insert(schema.routines).values({ id: 'old-arms', name: 'Arms', archived: true, customised: true }).run();
    db.update(schema.routines).set({ customised: true }).where(eq(schema.routines.id, 'push')).run();

    syncBuiltIns(db);

    expect(getExercise(db, 'zercher')).toMatchObject({ builtIn: false, customised: false });
    expect(getRoutine(db, 'old-arms')).toMatchObject({ builtIn: false, archived: true, customised: false });
    expect(getRoutine(db, 'push')).toMatchObject({ builtIn: true, customised: true });
  });
});
