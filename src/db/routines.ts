import { and, asc, eq, inArray, sql } from 'drizzle-orm';

import { customisedAfterLifterChange } from '@/domain/customised';

import type { Database, ExerciseRow, RoutineRow } from './database';
import { assertValidCustomisedState, notFound, RuleViolation } from './errors';
import { newId } from './ids';
import * as schema from './schema';
import { columnsOf, EMPTY_SET_VALUES, valuesOf, type SetValues } from './set-values';
import { getWorkout } from './workouts';

export type RoutineContent = {
  name: string;
  exercises: readonly { exerciseId: string; targetSets: readonly SetValues[] }[];
};

export type RoutineDetail = RoutineRow & {
  exercises: { id: string; exercise: ExerciseRow; targetSets: SetValues[] }[];
};

export function listRoutines(db: Database): RoutineRow[] {
  return db
    .select()
    .from(schema.routines)
    .where(eq(schema.routines.archived, false))
    .orderBy(asc(sql`lower(${schema.routines.name})`))
    .all();
}

export function getRoutine(db: Database, id: string): RoutineDetail {
  const routine = db.select().from(schema.routines).where(eq(schema.routines.id, id)).get();
  if (!routine) throw notFound('Routine', id);

  const routineExercises = db
    .select({ routineExercise: schema.routineExercises, exercise: schema.exercises })
    .from(schema.routineExercises)
    .innerJoin(schema.exercises, eq(schema.routineExercises.exerciseId, schema.exercises.id))
    .where(eq(schema.routineExercises.routineId, id))
    .orderBy(asc(schema.routineExercises.position))
    .all();
  const targets = routineExercises.length
    ? db
        .select()
        .from(schema.targetSets)
        .where(
          inArray(
            schema.targetSets.routineExerciseId,
            routineExercises.map(({ routineExercise }) => routineExercise.id),
          ),
        )
        .orderBy(asc(schema.targetSets.position))
        .all()
    : [];

  return {
    ...routine,
    exercises: routineExercises.map(({ routineExercise, exercise }) => ({
      id: routineExercise.id,
      exercise,
      targetSets: targets.filter((t) => t.routineExerciseId === routineExercise.id).map(valuesOf),
    })),
  };
}

/** The Routine, Archived or not, or null if there is none (for example a stale link). */
export function findRoutine(db: Database, id: string): RoutineDetail | null {
  const exists = db.select({ id: schema.routines.id }).from(schema.routines).where(eq(schema.routines.id, id)).get();
  return exists ? getRoutine(db, id) : null;
}

export function createRoutine(db: Database, content: RoutineContent): string {
  return db.transaction((tx) => {
    const id = newId();
    tx.insert(schema.routines).values({ id, name: routineName(content) }).run();
    insertContents(tx, id, content);
    return id;
  });
}

/** Replaces a Routine's name and contents. Saving a built-in makes it Customised. */
export function saveRoutine(db: Database, id: string, content: RoutineContent): void {
  db.transaction((tx) => {
    const routine = getRoutine(tx, id);
    const changes = { name: routineName(content), customised: customisedAfterLifterChange(routine) };
    assertValidCustomisedState('Routine', { ...routine, ...changes });
    tx.update(schema.routines).set(changes).where(eq(schema.routines.id, id)).run();
    tx.delete(schema.routineExercises).where(eq(schema.routineExercises.routineId, id)).run();
    insertContents(tx, id, content);
  });
}

/**
 * Archives a Routine that Workouts came from, or a built-in (so the catalog sync leaves it
 * removed); deletes any other. Workouts started from it are never changed.
 */
export function removeRoutine(db: Database, id: string): 'archived' | 'deleted' {
  return db.transaction((tx) => {
    const routine = getRoutine(tx, id);
    const used = tx.select({ id: schema.workouts.id }).from(schema.workouts).where(eq(schema.workouts.routineId, id)).get();
    if (routine.builtIn || used) {
      const changes = { archived: true, customised: customisedAfterLifterChange(routine) };
      assertValidCustomisedState('Routine', { ...routine, ...changes });
      tx.update(schema.routines).set(changes).where(eq(schema.routines.id, id)).run();
      return 'archived';
    }
    tx.delete(schema.routines).where(eq(schema.routines.id, id)).run();
    return 'deleted';
  });
}

/** A new Routine with the Workout's structure, targeting what was logged. */
export function createRoutineFromWorkout(db: Database, workoutId: string, name: string): string {
  return db.transaction((tx) => createRoutine(tx, { name, exercises: workoutContents(tx, workoutId) }));
}

/**
 * Gives a Routine the structure of a Workout started from it. Exercises the
 * Routine already had keep their Target Sets (the last one repeated for any
 * extra Sets); new Exercises target what was logged.
 */
export function updateRoutineFromWorkout(db: Database, routineId: string, workoutId: string): void {
  db.transaction((tx) => {
    const routine = getRoutine(tx, routineId);
    const unmatched = [...routine.exercises];
    const exercises = workoutContents(tx, workoutId).map((logged) => {
      const index = unmatched.findIndex((e) => e.exercise.id === logged.exerciseId);
      if (index === -1) return logged;
      const [previous] = unmatched.splice(index, 1);
      const targetSets = logged.targetSets.map(
        (_, i) => previous.targetSets[i] ?? previous.targetSets.at(-1) ?? EMPTY_SET_VALUES,
      );
      return { exerciseId: logged.exerciseId, targetSets };
    });
    saveRoutine(tx, routineId, { name: routine.name, exercises });
  });
}

function workoutContents(db: Database, workoutId: string): RoutineContent['exercises'] {
  return getWorkout(db, workoutId).exercises.map(({ exercise, sets }) => ({
    exerciseId: exercise.id,
    targetSets: sets.filter((s) => s.completedAt !== null).map(valuesOf),
  }));
}

function routineName(content: RoutineContent): string {
  const name = content.name.trim();
  if (name === '') throw new RuleViolation('routineNameEmpty', 'A Routine needs a name');
  return name;
}

function insertContents(db: Database, routineId: string, content: RoutineContent): void {
  content.exercises.forEach((routineExercise, position) => {
    const routineExerciseId = newId();
    db.insert(schema.routineExercises)
      .values({ id: routineExerciseId, routineId, exerciseId: routineExercise.exerciseId, position })
      .run();
    routineExercise.targetSets.forEach((target, setPosition) => {
      db.insert(schema.targetSets)
        .values({ id: newId(), routineExerciseId, position: setPosition, ...columnsOf(target) })
        .run();
    });
  });
}

/** The Routine's structure, for comparing with a Workout. Null if it no longer exists or is Archived. */
export function routineStructure(db: Database, routineId: string) {
  const routine = db
    .select()
    .from(schema.routines)
    .where(and(eq(schema.routines.id, routineId), eq(schema.routines.archived, false)))
    .get();
  if (!routine) return null;
  return getRoutine(db, routineId).exercises.map((e) => ({ exerciseId: e.exercise.id, setCount: e.targetSets.length }));
}
