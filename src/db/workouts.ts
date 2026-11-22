import { and, asc, desc, eq, inArray, isNotNull, isNull, lt, ne, sql } from 'drizzle-orm';

import type { ExerciseKind, LoggedSet } from '@/domain/exercise';
import { newPersonalRecords, type PersonalRecord } from '@/domain/personal-records';
import { placeholderFor } from '@/domain/placeholder';
import { structureChanged } from '@/domain/routine-structure';
import type { Weight } from '@/domain/weight';
import { defaultWorkoutName } from '@/domain/workout-name';
import { workoutState, type WorkoutState } from '@/domain/workout-state';

import type { Database, ExerciseRow, SetRow, WorkoutRow } from './database';
import { getExercise } from './exercises';
import { notFound, RuleViolation } from './errors';
import { newId } from './ids';
import { getRoutine, routineStructure } from './routines';
import * as schema from './schema';
import {
  columnsOf,
  isComplete,
  loggedSetOf,
  partialPerformance,
  valuesFromPerformance,
  valuesOf,
} from './set-values';
import { getSettings } from './settings';

export type WorkoutExerciseDetail = { id: string; exercise: ExerciseRow; notes: string | null; sets: SetRow[] };
export type WorkoutDetail = WorkoutRow & { exercises: WorkoutExerciseDetail[] };
export type ExerciseRecords = { exercise: ExerciseRow; records: PersonalRecord[] };

// ---- Reading ----------------------------------------------------------------

export function getWorkout(db: Database, id: string): WorkoutDetail {
  const workout = db.select().from(schema.workouts).where(eq(schema.workouts.id, id)).get();
  if (!workout) throw notFound('Workout', id);

  const workoutExercises = db
    .select({ workoutExercise: schema.workoutExercises, exercise: schema.exercises })
    .from(schema.workoutExercises)
    .innerJoin(schema.exercises, eq(schema.workoutExercises.exerciseId, schema.exercises.id))
    .where(eq(schema.workoutExercises.workoutId, id))
    .orderBy(asc(schema.workoutExercises.position))
    .all();
  const setRows = workoutExercises.length
    ? db
        .select()
        .from(schema.sets)
        .where(
          inArray(
            schema.sets.workoutExerciseId,
            workoutExercises.map(({ workoutExercise }) => workoutExercise.id),
          ),
        )
        .orderBy(asc(schema.sets.position))
        .all()
    : [];

  return {
    ...workout,
    exercises: workoutExercises.map(({ workoutExercise, exercise }) => ({
      id: workoutExercise.id,
      exercise,
      notes: workoutExercise.notes,
      sets: setRows.filter((s) => s.workoutExerciseId === workoutExercise.id),
    })),
  };
}

/** Where a Workout is in its lifecycle: Active, finished, or Being Edited. */
export function workoutStateOf(workout: WorkoutDetail): WorkoutState {
  return workoutState(workout, workout.exercises.flatMap((e) => e.sets));
}

/** A Workout by id, or null when there is none (for screens opened by link). */
export function findWorkout(db: Database, id: string): WorkoutDetail | null {
  const exists = db.select({ id: schema.workouts.id }).from(schema.workouts).where(eq(schema.workouts.id, id)).get();
  return exists ? getWorkout(db, id) : null;
}

export function getActiveWorkout(db: Database): WorkoutDetail | null {
  const active = db.select({ id: schema.workouts.id }).from(schema.workouts).where(isNull(schema.workouts.finishedAt)).get();
  return active ? getWorkout(db, active.id) : null;
}

/**
 * Finished Workouts, newest first, with the Exercises and number of their completed Sets (so a
 * Workout Being Edited shows only what is saved).
 */
export function listWorkouts(db: Database): (WorkoutRow & { exerciseNames: string[]; setCount: number })[] {
  const workouts = db
    .select()
    .from(schema.workouts)
    .where(isNotNull(schema.workouts.finishedAt))
    .orderBy(desc(schema.workouts.startedAt))
    .all();
  return workouts.map((workout) => {
    const logged = getWorkout(db, workout.id)
      .exercises.map((e) => ({ name: e.exercise.name, setCount: e.sets.filter((s) => s.completedAt !== null).length }))
      .filter((e) => e.setCount > 0);
    return {
      ...workout,
      exerciseNames: logged.map((e) => e.name),
      setCount: logged.reduce((n, e) => n + e.setCount, 0),
    };
  });
}

/** Every finished Workout that logged an Exercise, newest first, with the Sets logged for it. */
export function exerciseHistory(
  db: Database,
  exerciseId: string,
): { workoutId: string; name: string; startedAt: Date; sets: LoggedSet<ExerciseKind>[] }[] {
  const exercise = getExercise(db, exerciseId);
  const rows = loggedRowsOf(db, exerciseId);
  const byWorkout = new Map<string, { workoutId: string; name: string; startedAt: Date; sets: LoggedSet<ExerciseKind>[] }>();
  for (const { workout, set } of rows) {
    const logged = loggedSetOf(exercise.kind, set);
    if (!logged) continue;
    const group = byWorkout.get(workout.id) ?? { workoutId: workout.id, name: workout.name, startedAt: workout.startedAt, sets: [] };
    group.sets.push(logged);
    byWorkout.set(workout.id, group);
  }
  return [...byWorkout.values()];
}

/**
 * Previous for each Set of a Workout Exercise: the Sets logged for the same
 * Exercise in the most recent earlier finished Workout, matched by position.
 */
export function previousSets(db: Database, workoutExerciseId: string): (LoggedSet<ExerciseKind> | null)[] {
  const { workout, exercise } = workoutExerciseContext(db, workoutExerciseId);
  return previousFor(db, exercise, workout);
}

/** New Personal Records set by a Workout, compared with every earlier finished Workout. */
export function workoutRecords(db: Database, workoutId: string): ExerciseRecords[] {
  const workout = getWorkout(db, workoutId);
  const seen = new Set<string>();
  const result: ExerciseRecords[] = [];
  for (const { exercise } of workout.exercises) {
    if (seen.has(exercise.id)) continue;
    seen.add(exercise.id);

    const thisWorkout: LoggedSet<ExerciseKind>[] = [];
    const history: LoggedSet<ExerciseKind>[] = [];
    for (const { workout: w, set } of loggedRowsOf(db, exercise.id)) {
      const logged = loggedSetOf(exercise.kind, set);
      if (!logged) continue;
      if (w.id === workout.id) thisWorkout.push(logged);
      else if (w.startedAt < workout.startedAt) history.push(logged);
    }
    const records = newPersonalRecords(exercise.kind, history, thisWorkout);
    if (records.length) result.push({ exercise, records });
  }
  return result;
}

// ---- Starting and ending ----------------------------------------------------

/** Starts the Active Workout, empty or as a copy of a Routine. */
export function startWorkout(db: Database, { routineId, now }: { routineId?: string; now: Date }): string {
  return db.transaction((tx) => {
    if (getActiveWorkout(tx)) throw new RuleViolation('activeWorkoutExists', 'A Workout is already in progress');
    return createWorkout(tx, { routineId, startedAt: now, finishedAt: null });
  });
}

/** Logs a Workout after the fact. It is created finished; complete its Sets, then call saveWorkoutEdits. */
export function logPastWorkout(
  db: Database,
  input: { routineId?: string; name?: string; startedAt: Date; finishedAt: Date },
): string {
  if (input.finishedAt < input.startedAt) {
    throw new RuleViolation('invalidWorkoutTimes', 'A Workout cannot finish before it starts');
  }
  return db.transaction((tx) => createWorkout(tx, input));
}

export type FinishResult = { records: ExerciseRecords[]; routineChanged: boolean };

/**
 * Finishes the Active Workout. Sets that were never completed, and Exercises
 * left with no Sets, are dropped. Reports new Personal Records and whether the
 * structure differs from the Routine it was started from.
 */
export function finishWorkout(db: Database, workoutId: string, now: Date): FinishResult {
  return db.transaction((tx) => {
    const workout = getWorkout(tx, workoutId);
    if (workoutStateOf(workout) !== 'active') throw new RuleViolation('workoutNotActive', 'This Workout is already finished');
    removeUncompletedSets(tx, workoutId);
    tx.update(schema.workouts).set({ finishedAt: now, restEndsAt: null }).where(eq(schema.workouts.id, workoutId)).run();

    return { records: workoutRecords(tx, workoutId), routineChanged: routineChangedBy(tx, workoutId) };
  });
}

/**
 * Whether a Workout's structure differs from the Routine it was started from, which is when
 * the lifter is offered to update that Routine. False once the Routine has been updated, and
 * for a Workout with no Routine or whose Routine is gone or Archived.
 */
export function routineChangedBy(db: Database, workoutId: string): boolean {
  const { routineId } = getWorkout(db, workoutId);
  const routine = routineId ? routineStructure(db, routineId) : null;
  return routine !== null && structureChanged(routine, workoutStructure(db, workoutId));
}

/** Tidies a finished Workout after editing, dropping Sets that were never completed. */
export function saveWorkoutEdits(db: Database, workoutId: string): void {
  db.transaction((tx) => {
    const workout = getWorkout(tx, workoutId);
    if (workoutStateOf(workout) === 'active') throw new RuleViolation('workoutNotActive', 'Finish the Active Workout instead');
    removeUncompletedSets(tx, workoutId);
  });
}

export function discardWorkout(db: Database, workoutId: string): void {
  db.transaction((tx) => {
    const workout = getWorkout(tx, workoutId);
    if (workoutStateOf(workout) !== 'active') {
      throw new RuleViolation('workoutNotActive', 'Only the Active Workout can be discarded');
    }
    tx.delete(schema.workouts).where(eq(schema.workouts.id, workoutId)).run();
  });
}

/**
 * Discards the Active Workout and starts a new one in a single transaction, so a refused
 * start (an unknown Routine, say) keeps the Active Workout. Returns the new Workout's id.
 */
export function discardAndStartWorkout(
  db: Database,
  activeWorkoutId: string,
  input: { routineId?: string; now: Date },
): string {
  return db.transaction((tx) => {
    discardWorkout(tx, activeWorkoutId);
    return startWorkout(tx, input);
  });
}

/** Deletes a finished Workout from History. The Active Workout is discarded instead. */
export function deleteWorkout(db: Database, workoutId: string): void {
  db.transaction((tx) => {
    const workout = getWorkout(tx, workoutId);
    if (workoutStateOf(workout) === 'active') throw new RuleViolation('workoutNotActive', 'Discard the Active Workout instead');
    tx.delete(schema.workouts).where(eq(schema.workouts.id, workoutId)).run();
  });
}

/**
 * Tidies finished Workouts whose edit was abandoned before Done (the app was killed, say): a
 * Workout left Being Edited has its incomplete Sets dropped, and a finished Workout with nothing
 * completed is deleted. Runs on launch.
 */
export function tidyAbandonedEdits(db: Database): void {
  db.transaction((tx) => {
    for (const { id } of finishedWithIncompleteOrNoSets(tx)) {
      const workout = getWorkout(tx, id);
      const sets = workout.exercises.flatMap((e) => e.sets);
      if (!sets.some((set) => set.completedAt !== null)) {
        tx.delete(schema.workouts).where(eq(schema.workouts.id, id)).run();
      } else if (workoutStateOf(workout) === 'beingEdited') {
        removeUncompletedSets(tx, id);
      }
    }
  });
}

/** Candidates for the launch tidy, found in SQL so launch doesn't load every Workout. */
function finishedWithIncompleteOrNoSets(db: Database): { id: string }[] {
  const setsWhere = (completed: 'is null' | 'is not null') =>
    sql`select 1 from ${schema.sets} join ${schema.workoutExercises}
      on ${schema.sets.workoutExerciseId} = ${schema.workoutExercises.id}
      where ${schema.workoutExercises.workoutId} = ${schema.workouts.id}
      and ${schema.sets.completedAt} ${sql.raw(completed)}`;
  return db
    .select({ id: schema.workouts.id })
    .from(schema.workouts)
    .where(
      and(
        isNotNull(schema.workouts.finishedAt),
        sql`(exists (${setsWhere('is null')}) or not exists (${setsWhere('is not null')}))`,
      ),
    )
    .all();
}

// ---- Editing ----------------------------------------------------------------

export function updateWorkout(
  db: Database,
  workoutId: string,
  patch: { name?: string; notes?: string | null; startedAt?: Date; finishedAt?: Date },
): void {
  db.transaction((tx) => {
    const workout = getWorkout(tx, workoutId);
    const startedAt = patch.startedAt ?? workout.startedAt;
    const finishedAt = patch.finishedAt ?? workout.finishedAt;
    if (patch.finishedAt !== undefined && workoutStateOf(workout) === 'active') {
      throw new RuleViolation('workoutNotActive', 'Use finishWorkout to finish the Active Workout');
    }
    if (finishedAt !== null && finishedAt < startedAt) {
      throw new RuleViolation('invalidWorkoutTimes', 'A Workout cannot finish before it starts');
    }
    if (patch.name !== undefined && patch.name.trim() === '') {
      throw new RuleViolation('workoutNameEmpty', 'A Workout needs a name');
    }
    tx.update(schema.workouts)
      .set({ ...patch, name: patch.name?.trim() })
      .where(eq(schema.workouts.id, workoutId))
      .run();
  });
}

/** Adds an Exercise to the end of a Workout, with one empty Set. */
export function addExerciseToWorkout(db: Database, workoutId: string, exerciseId: string): string {
  return db.transaction((tx) => {
    const workout = getWorkout(tx, workoutId);
    getExercise(tx, exerciseId);
    const id = newId();
    tx.insert(schema.workoutExercises)
      .values({ id, workoutId, exerciseId, position: workout.exercises.length })
      .run();
    tx.insert(schema.sets).values({ id: newId(), workoutExerciseId: id, position: 0 }).run();
    return id;
  });
}

export function removeWorkoutExercise(db: Database, workoutExerciseId: string): void {
  db.transaction((tx) => {
    const { workout } = workoutExerciseContext(tx, workoutExerciseId);
    tx.delete(schema.workoutExercises).where(eq(schema.workoutExercises.id, workoutExerciseId)).run();
    renumberExercises(tx, workout.id);
  });
}

export function moveWorkoutExercise(db: Database, workoutExerciseId: string, toIndex: number): void {
  db.transaction((tx) => {
    const { workout } = workoutExerciseContext(tx, workoutExerciseId);
    const ids = getWorkout(tx, workout.id).exercises.map((e) => e.id);
    ids.splice(ids.indexOf(workoutExerciseId), 1);
    ids.splice(Math.max(0, Math.min(toIndex, ids.length)), 0, workoutExerciseId);
    ids.forEach((id, position) =>
      tx.update(schema.workoutExercises).set({ position }).where(eq(schema.workoutExercises.id, id)).run(),
    );
  });
}

/**
 * Replaces the Exercise in a Workout Exercise. Sets carry over if the Exercise
 * Kind matches; otherwise their values no longer make sense and are cleared.
 */
export function swapWorkoutExercise(db: Database, workoutExerciseId: string, exerciseId: string): void {
  db.transaction((tx) => {
    const { exercise: current } = workoutExerciseContext(tx, workoutExerciseId);
    const replacement = getExercise(tx, exerciseId);
    tx.update(schema.workoutExercises).set({ exerciseId }).where(eq(schema.workoutExercises.id, workoutExerciseId)).run();
    if (replacement.kind !== current.kind) {
      tx.update(schema.sets)
        .set({ loadValue: null, loadUnit: null, reps: null, durationSeconds: null, completedAt: null })
        .where(eq(schema.sets.workoutExerciseId, workoutExerciseId))
        .run();
    }
  });
}

export function setWorkoutExerciseNotes(db: Database, workoutExerciseId: string, notes: string | null): void {
  db.update(schema.workoutExercises).set({ notes }).where(eq(schema.workoutExercises.id, workoutExerciseId)).run();
}

/** Adds an empty Set to the end of a Workout Exercise. */
export function addSet(db: Database, workoutExerciseId: string): string {
  return db.transaction((tx) => {
    workoutExerciseContext(tx, workoutExerciseId);
    const count = tx.select().from(schema.sets).where(eq(schema.sets.workoutExerciseId, workoutExerciseId)).all().length;
    const id = newId();
    tx.insert(schema.sets).values({ id, workoutExerciseId, position: count }).run();
    return id;
  });
}

export function removeSet(db: Database, setId: string): void {
  db.transaction((tx) => {
    const set = getSet(tx, setId);
    tx.delete(schema.sets).where(eq(schema.sets.id, setId)).run();
    renumberSets(tx, set.workoutExerciseId);
  });
}

/**
 * Records what the lifter typed into a Set. A typed load (a number) is stored in the
 * current Display Unit; a stepped load (a Weight) keeps its own unit (ADR 0002). null
 * clears a field so it falls back to Previous.
 */
export function updateSet(
  db: Database,
  setId: string,
  typed: {
    load?: number | Weight | null;
    reps?: number | null;
    durationSeconds?: number | null;
    isWarmUp?: boolean;
  },
): void {
  db.transaction((tx) => {
    getSet(tx, setId);
    const changes: Partial<SetRow> = {};
    if (typeof typed.load === 'number') {
      changes.loadValue = typed.load;
      changes.loadUnit = getSettings(tx).displayUnit;
    } else if (typed.load !== undefined) {
      changes.loadValue = typed.load?.value ?? null;
      changes.loadUnit = typed.load?.unit ?? null;
    }
    if (typed.reps !== undefined) changes.reps = typed.reps;
    if (typed.durationSeconds !== undefined) changes.durationSeconds = typed.durationSeconds;
    if (typed.isWarmUp !== undefined) changes.isWarmUp = typed.isWarmUp;
    tx.update(schema.sets).set(changes).where(eq(schema.sets.id, setId)).run();
  });
}

/** `now` for an Active Workout; for a finished one, the nearest moment within it. */
function withinWorkout(workout: WorkoutRow, now: Date): Date {
  if (workout.finishedAt === null) return now;
  if (now > workout.finishedAt) return workout.finishedAt;
  if (now < workout.startedAt) return workout.startedAt;
  return now;
}

/**
 * Completes a Set, filling any empty field from Previous exactly (keeping its
 * unit). In the Active Workout this starts the Rest Timer. A Set completed while
 * editing a finished Workout is dated within it: `now` held between its start and end.
 */
export function completeSet(db: Database, setId: string, now: Date): void {
  db.transaction((tx) => {
    const set = getSet(tx, setId);
    const { workout, exercise } = workoutExerciseContext(tx, set.workoutExerciseId);
    const previous = previousFor(tx, exercise, workout)[set.position] ?? undefined;
    const placeholder = placeholderFor(partialPerformance(exercise.kind, valuesOf(set)), previous);
    if (!isComplete(exercise.kind, placeholder)) {
      throw new RuleViolation('setIncomplete', 'This Set is missing a value and has no Previous to fall back on');
    }

    tx.update(schema.sets)
      .set({ ...columnsOf(valuesFromPerformance(exercise.kind, placeholder)), completedAt: withinWorkout(workout, now) })
      .where(eq(schema.sets.id, setId))
      .run();

    if (workoutStateOf(getWorkout(tx, workout.id)) === 'active') {
      const restSeconds = exercise.restSeconds ?? getSettings(tx).defaultRestSeconds;
      tx.update(schema.workouts)
        .set({ restEndsAt: new Date(now.getTime() + restSeconds * 1000) })
        .where(eq(schema.workouts.id, workout.id))
        .run();
    }
  });
}

export function uncompleteSet(db: Database, setId: string): void {
  db.update(schema.sets).set({ completedAt: null }).where(eq(schema.sets.id, setId)).run();
}

// ---- Rest Timer -------------------------------------------------------------

/** Moves the Rest Timer's end by `deltaSeconds`; a timer moved into the past stops. */
export function adjustRestTimer(db: Database, workoutId: string, deltaSeconds: number, now: Date): void {
  db.transaction((tx) => {
    const workout = getWorkout(tx, workoutId);
    // An elapsed Rest Timer is over: adjusting it stops it rather than starting it again.
    if (workout.restEndsAt === null || workout.restEndsAt <= now) {
      tx.update(schema.workouts).set({ restEndsAt: null }).where(eq(schema.workouts.id, workoutId)).run();
      return;
    }
    const endsAt = new Date(workout.restEndsAt.getTime() + deltaSeconds * 1000);
    tx.update(schema.workouts)
      .set({ restEndsAt: endsAt > now ? endsAt : null })
      .where(eq(schema.workouts.id, workoutId))
      .run();
  });
}

export function stopRestTimer(db: Database, workoutId: string): void {
  db.update(schema.workouts).set({ restEndsAt: null }).where(eq(schema.workouts.id, workoutId)).run();
}

// ---- Internals --------------------------------------------------------------

function createWorkout(
  db: Database,
  input: { routineId?: string; name?: string; startedAt: Date; finishedAt: Date | null },
): string {
  const routine = input.routineId ? getRoutine(db, input.routineId) : undefined;
  const id = newId();
  db.insert(schema.workouts)
    .values({
      id,
      name: input.name?.trim() || routine?.name || defaultWorkoutName(input.startedAt),
      routineId: routine?.id ?? null,
      startedAt: input.startedAt,
      finishedAt: input.finishedAt,
    })
    .run();
  routine?.exercises.forEach((routineExercise, position) => {
    const workoutExerciseId = newId();
    db.insert(schema.workoutExercises)
      .values({ id: workoutExerciseId, workoutId: id, exerciseId: routineExercise.exercise.id, position })
      .run();
    routineExercise.targetSets.forEach((target, setPosition) => {
      db.insert(schema.sets)
        .values({ id: newId(), workoutExerciseId, position: setPosition, ...columnsOf(target) })
        .run();
    });
  });
  return id;
}

function getSet(db: Database, setId: string): SetRow {
  const set = db.select().from(schema.sets).where(eq(schema.sets.id, setId)).get();
  if (!set) throw notFound('Set', setId);
  return set;
}

function workoutExerciseContext(db: Database, workoutExerciseId: string) {
  const row = db
    .select({ workout: schema.workouts, exercise: schema.exercises })
    .from(schema.workoutExercises)
    .innerJoin(schema.workouts, eq(schema.workoutExercises.workoutId, schema.workouts.id))
    .innerJoin(schema.exercises, eq(schema.workoutExercises.exerciseId, schema.exercises.id))
    .where(eq(schema.workoutExercises.id, workoutExerciseId))
    .get();
  if (!row) throw notFound('Workout Exercise', workoutExerciseId);
  return row;
}

/** Completed Sets of an Exercise in finished Workouts, newest Workout first. */
function loggedRowsOf(db: Database, exerciseId: string) {
  return db
    .select({ workout: schema.workouts, set: schema.sets })
    .from(schema.sets)
    .innerJoin(schema.workoutExercises, eq(schema.sets.workoutExerciseId, schema.workoutExercises.id))
    .innerJoin(schema.workouts, eq(schema.workoutExercises.workoutId, schema.workouts.id))
    .where(
      and(
        eq(schema.workoutExercises.exerciseId, exerciseId),
        isNotNull(schema.sets.completedAt),
        isNotNull(schema.workouts.finishedAt),
      ),
    )
    .orderBy(desc(schema.workouts.startedAt), asc(schema.workoutExercises.position), asc(schema.sets.position))
    .all();
}

function previousFor(
  db: Database,
  exercise: ExerciseRow,
  workout: WorkoutRow,
): (LoggedSet<ExerciseKind> | null)[] {
  const latest = db
    .select({ workoutExerciseId: schema.workoutExercises.id })
    .from(schema.sets)
    .innerJoin(schema.workoutExercises, eq(schema.sets.workoutExerciseId, schema.workoutExercises.id))
    .innerJoin(schema.workouts, eq(schema.workoutExercises.workoutId, schema.workouts.id))
    .where(
      and(
        eq(schema.workoutExercises.exerciseId, exercise.id),
        ne(schema.workouts.id, workout.id),
        isNotNull(schema.workouts.finishedAt),
        lt(schema.workouts.startedAt, workout.startedAt),
        isNotNull(schema.sets.completedAt),
      ),
    )
    .orderBy(desc(schema.workouts.startedAt), asc(schema.workoutExercises.position))
    .get();
  if (!latest) return [];
  return db
    .select()
    .from(schema.sets)
    .where(and(eq(schema.sets.workoutExerciseId, latest.workoutExerciseId), isNotNull(schema.sets.completedAt)))
    .orderBy(asc(schema.sets.position))
    .all()
    .map((row) => loggedSetOf(exercise.kind, row));
}

function removeUncompletedSets(db: Database, workoutId: string): void {
  const workout = getWorkout(db, workoutId);
  const uncompleted = workout.exercises.flatMap((e) => e.sets.filter((s) => s.completedAt === null).map((s) => s.id));
  if (uncompleted.length) db.delete(schema.sets).where(inArray(schema.sets.id, uncompleted)).run();

  const emptied = workout.exercises.filter((e) => e.sets.every((s) => s.completedAt === null)).map((e) => e.id);
  if (emptied.length === workout.exercises.length) {
    throw new RuleViolation('nothingLogged', 'No Sets were completed; discard or delete the Workout instead');
  }
  if (emptied.length) db.delete(schema.workoutExercises).where(inArray(schema.workoutExercises.id, emptied)).run();

  renumberExercises(db, workoutId);
  for (const workoutExercise of getWorkout(db, workoutId).exercises) renumberSets(db, workoutExercise.id);
}

function renumberExercises(db: Database, workoutId: string): void {
  getWorkout(db, workoutId).exercises.forEach((workoutExercise, position) =>
    db.update(schema.workoutExercises).set({ position }).where(eq(schema.workoutExercises.id, workoutExercise.id)).run(),
  );
}

function renumberSets(db: Database, workoutExerciseId: string): void {
  db.select()
    .from(schema.sets)
    .where(eq(schema.sets.workoutExerciseId, workoutExerciseId))
    .orderBy(asc(schema.sets.position))
    .all()
    .forEach((set, position) => db.update(schema.sets).set({ position }).where(eq(schema.sets.id, set.id)).run());
}

function workoutStructure(db: Database, workoutId: string) {
  return getWorkout(db, workoutId).exercises.map((e) => ({ exerciseId: e.exercise.id, setCount: e.sets.length }));
}
