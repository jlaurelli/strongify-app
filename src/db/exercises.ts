import { asc, eq, sql } from 'drizzle-orm';

import { customisedAfterLifterChange } from '@/domain/customised';
import { isExerciseNameAvailable, type ExerciseKind } from '@/domain/exercise';

import type { Database, ExerciseRow } from './database';
import { assertValidCustomisedState, notFound, RuleViolation } from './errors';
import { newId } from './ids';
import * as schema from './schema';

export function listExercises(db: Database, { includeArchived = false } = {}): ExerciseRow[] {
  const query = db.select().from(schema.exercises);
  const filtered = includeArchived ? query : query.where(eq(schema.exercises.archived, false));
  return filtered.orderBy(asc(sql`lower(${schema.exercises.name})`)).all();
}

export function getExercise(db: Database, id: string): ExerciseRow {
  const exercise = findExercise(db, id);
  if (!exercise) throw notFound('Exercise', id);
  return exercise;
}

/** The Exercise with this id, or null if there is none (e.g. a link to a deleted Exercise). */
export function findExercise(db: Database, id: string): ExerciseRow | null {
  return db.select().from(schema.exercises).where(eq(schema.exercises.id, id)).get() ?? null;
}

export function createExercise(
  db: Database,
  input: { name: string; kind: ExerciseKind; restSeconds?: number | null },
): string {
  return db.transaction((tx) => {
    const name = input.name.trim();
    assertNameAvailable(tx, name);
    const id = newId();
    tx.insert(schema.exercises)
      .values({ id, name, kind: input.kind, restSeconds: input.restSeconds ?? null })
      .run();
    return id;
  });
}

/** Edits an Exercise. Editing a built-in makes it Customised. */
export function updateExercise(
  db: Database,
  id: string,
  patch: { name?: string; kind?: ExerciseKind; restSeconds?: number | null },
): void {
  db.transaction((tx) => {
    const exercise = getExercise(tx, id);
    const changes: Partial<ExerciseRow> = { customised: customisedAfterLifterChange(exercise) };

    if (patch.name !== undefined) {
      changes.name = patch.name.trim();
      if (!exercise.archived) assertNameAvailable(tx, changes.name, id);
    }
    if (patch.kind !== undefined && patch.kind !== exercise.kind) {
      if (isReferenced(tx, id)) {
        throw new RuleViolation('exerciseKindLocked', 'An Exercise used in a Routine or Workout cannot change kind');
      }
      changes.kind = patch.kind;
    }
    if (patch.restSeconds !== undefined) changes.restSeconds = patch.restSeconds;

    assertValidCustomisedState('Exercise', { ...exercise, ...changes });
    tx.update(schema.exercises).set(changes).where(eq(schema.exercises.id, id)).run();
  });
}

/**
 * Removes an Exercise from use. Built-ins, and anything a Routine or Workout
 * refers to, are Archived; an unused custom Exercise is deleted outright.
 */
export function removeExercise(db: Database, id: string): 'archived' | 'deleted' {
  return db.transaction((tx) => {
    const exercise = getExercise(tx, id);
    if (exercise.builtIn || isReferenced(tx, id)) {
      const changes = { archived: true, customised: customisedAfterLifterChange(exercise) };
      assertValidCustomisedState('Exercise', { ...exercise, ...changes });
      tx.update(schema.exercises).set(changes).where(eq(schema.exercises.id, id)).run();
      return 'archived';
    }
    tx.delete(schema.exercises).where(eq(schema.exercises.id, id)).run();
    return 'deleted';
  });
}

export function unarchiveExercise(db: Database, id: string): void {
  db.transaction((tx) => {
    const exercise = getExercise(tx, id);
    assertNameAvailable(tx, exercise.name, id);
    assertValidCustomisedState('Exercise', { ...exercise, archived: false });
    tx.update(schema.exercises).set({ archived: false }).where(eq(schema.exercises.id, id)).run();
  });
}

function assertNameAvailable(db: Database, name: string, exceptId?: string): void {
  if (name.trim() === '') throw new RuleViolation('exerciseNameEmpty', 'An Exercise needs a name');
  const active = db.select().from(schema.exercises).where(eq(schema.exercises.archived, false)).all();
  if (!isExerciseNameAvailable(name, active, exceptId)) {
    throw new RuleViolation('exerciseNameTaken', `An active Exercise is already called "${name}"`);
  }
}

function isReferenced(db: Database, exerciseId: string): boolean {
  const inRoutine = db
    .select({ id: schema.routineExercises.id })
    .from(schema.routineExercises)
    .where(eq(schema.routineExercises.exerciseId, exerciseId))
    .get();
  const inWorkout = db
    .select({ id: schema.workoutExercises.id })
    .from(schema.workoutExercises)
    .where(eq(schema.workoutExercises.exerciseId, exerciseId))
    .get();
  return inRoutine !== undefined || inWorkout !== undefined;
}
