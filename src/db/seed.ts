import { and, eq, ne, sql } from 'drizzle-orm';

import { BUILT_IN_EXERCISES, BUILT_IN_ROUTINES, type BuiltInRoutine } from '@/domain/catalog';
import { itemOrigin } from '@/domain/item-origin';

import type { Database } from './database';
import * as schema from './schema';

/**
 * Brings the settings row and built-in catalog up to date. Runs on every launch.
 *
 * - New built-ins are added.
 * - Built-ins the lifter has customised (edited or archived) are never touched.
 * - Uncustomised built-ins pick up name fixes and, for Routines, content fixes.
 * - A built-in whose name clashes with one of the lifter's active Exercises is
 *   skipped (and retried next launch), as is any Routine that would need it.
 * - Custom Exercises and Routines are made not Customised: only built-ins can be, but
 *   archiving a custom Routine used to mark it, so older data may still carry the flag.
 */
export function syncBuiltIns(db: Database): void {
  db.transaction((tx) => {
    tx.insert(schema.settings).values({}).onConflictDoNothing().run();
    tx.update(schema.exercises).set({ customised: false }).where(eq(schema.exercises.builtIn, false)).run();
    tx.update(schema.routines).set({ customised: false }).where(eq(schema.routines.builtIn, false)).run();

    for (const builtIn of BUILT_IN_EXERCISES) {
      const existing = tx.select().from(schema.exercises).where(eq(schema.exercises.id, builtIn.id)).get();
      if (existing && itemOrigin(existing) === 'builtInCustomised') continue;
      if (existing?.name === builtIn.name) continue;
      if (isNameTaken(tx, builtIn.name, builtIn.id)) continue;

      if (existing) {
        tx.update(schema.exercises).set({ name: builtIn.name }).where(eq(schema.exercises.id, builtIn.id)).run();
      } else {
        tx.insert(schema.exercises).values({ ...builtIn, builtIn: true }).run();
      }
    }

    for (const builtIn of BUILT_IN_ROUTINES) {
      const existing = tx.select().from(schema.routines).where(eq(schema.routines.id, builtIn.id)).get();
      if (existing && itemOrigin(existing) === 'builtInCustomised') continue;
      if (!allExercisesPresent(tx, builtIn)) continue;

      if (existing) {
        tx.update(schema.routines).set({ name: builtIn.name }).where(eq(schema.routines.id, builtIn.id)).run();
        tx.delete(schema.routineExercises).where(eq(schema.routineExercises.routineId, builtIn.id)).run();
      } else {
        tx.insert(schema.routines).values({ id: builtIn.id, name: builtIn.name, builtIn: true }).run();
      }
      insertRoutineContents(tx, builtIn);
    }
  });
}

function isNameTaken(db: Database, name: string, exceptId: string): boolean {
  const clash = db
    .select({ id: schema.exercises.id })
    .from(schema.exercises)
    .where(
      and(
        eq(schema.exercises.archived, false),
        ne(schema.exercises.id, exceptId),
        sql`lower(trim(${schema.exercises.name})) = lower(trim(${name}))`,
      ),
    )
    .get();
  return clash !== undefined;
}

function allExercisesPresent(db: Database, routine: BuiltInRoutine): boolean {
  return routine.exercises.every(
    ({ exerciseId }) =>
      db.select({ id: schema.exercises.id }).from(schema.exercises).where(eq(schema.exercises.id, exerciseId)).get() !==
      undefined,
  );
}

/** Built-in Routine contents get deterministic IDs so re-syncing replaces them cleanly. */
function insertRoutineContents(db: Database, routine: BuiltInRoutine): void {
  routine.exercises.forEach((routineExercise, position) => {
    const routineExerciseId = `${routine.id}/${position}`;
    db.insert(schema.routineExercises)
      .values({ id: routineExerciseId, routineId: routine.id, exerciseId: routineExercise.exerciseId, position })
      .run();
    routineExercise.targetSets.forEach((target, setPosition) => {
      db.insert(schema.targetSets)
        .values({ id: `${routineExerciseId}/${setPosition}`, routineExerciseId, position: setPosition, ...target })
        .run();
    });
  });
}
