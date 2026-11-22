import { isExerciseNameAvailable, type ExerciseKind } from '@/domain/exercise';
import { isValidCustomisedState, type CustomisedFlags } from '@/domain/customised';
import type { WeightUnit } from '@/domain/weight';
import { workoutState } from '@/domain/workout-state';

import {
  BACKUP_FORMAT,
  BACKUP_VERSION,
  type Backup,
  type BackupExercise,
  type BackupRoutine,
  type BackupSet,
  type BackupTargetSet,
  type BackupWorkout,
  type Timestamp,
} from './backup';
import type { Database } from './database';
import { RuleViolation } from './errors';
import { newId } from './ids';
import * as schema from './schema';
import { syncBuiltIns } from './seed';
import { columnsOf, fitsKind } from './set-values';

/**
 * Replaces all of the lifter's data with the Backup in `text` (the file's contents).
 *
 * The file is untrusted: the whole document is checked by `readBackup` before anything is
 * written, and the replacement runs in a single transaction, so a refused or failed import
 * leaves the existing data exactly as it was. Built-ins missing from the Backup are restored
 * by the built-in sync inside the same transaction.
 */
export function importBackup(db: Database, text: string): void {
  const backup = readBackup(text);
  db.transaction((tx) => {
    deleteEverything(tx);
    tx.update(schema.settings).set(backup.settings).run();
    insertBackup(tx, backup);
    syncBuiltIns(tx);
  });
}

/**
 * Parses and checks a Backup file's text against the strict schema of the current version:
 * every required field present with the right type, no unknown fields, enums from their lists,
 * unique ids, every reference pointing at a record in the same Backup, and the rules the app
 * enforces on its own data (non-empty names, unique active Exercise names, valid origin and
 * Archived combinations for Exercises and Routines, one Active Workout, valid times, no Rest
 * Timer on a finished Workout, no incomplete Sets in a finished Workout, completed Sets that fit
 * their Exercise Kind).
 * Throws a RuleViolation ('invalidBackup') whose message says where the file is wrong.
 */
export function readBackup(text: string): Backup {
  let document: unknown;
  try {
    document = JSON.parse(text);
  } catch {
    throw invalid('The file is not JSON');
  }
  if (!isRecord(document) || document.format !== BACKUP_FORMAT) throw invalid('The file is not a Strongify backup');
  if (document.version !== BACKUP_VERSION) {
    throw invalid(`Backup version ${JSON.stringify(document.version)} is not supported; this app reads version ${BACKUP_VERSION}`);
  }

  const fields = record(document, '', ['format', 'version', 'exportedAt', 'settings', 'exercises', 'routines', 'workouts']);
  const backup: Backup = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: timestamp(fields.exportedAt, 'exportedAt'),
    settings: readSettings(fields.settings, 'settings'),
    exercises: list(fields.exercises, 'exercises', readExercise),
    routines: list(fields.routines, 'routines', readRoutine),
    workouts: list(fields.workouts, 'workouts', readWorkout),
  };
  checkRelations(backup);
  return backup;
}

const EXERCISE_KINDS = ['weightReps', 'bodyweightReps', 'weightedBodyweight', 'duration'] as const satisfies readonly ExerciseKind[];
const WEIGHT_UNITS = ['kg', 'lb'] as const satisfies readonly WeightUnit[];
const THEMES = ['dark', 'light', 'system'] as const;

const invalid = (problem: string) => new RuleViolation('invalidBackup', problem);
const field = (path: string, key: string) => (path === '' ? key : `${path}.${key}`);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** An object with exactly these fields. */
function record<K extends string>(value: unknown, path: string, keys: readonly K[]): Record<K, unknown> {
  if (!isRecord(value)) throw invalid(`${path} must be an object`);
  for (const key of keys) {
    if (!Object.hasOwn(value, key)) throw invalid(`${field(path, key)} is missing`);
  }
  for (const key of Object.keys(value)) {
    if (!(keys as readonly string[]).includes(key)) throw invalid(`${field(path, key)} is not a field of a backup`);
  }
  return value as Record<K, unknown>;
}

function list<T>(value: unknown, path: string, readItem: (item: unknown, path: string) => T): T[] {
  if (!Array.isArray(value)) throw invalid(`${path} must be a list`);
  return value.map((item, index) => readItem(item, `${path}[${index}]`));
}

function nullable<T>(value: unknown, path: string, read: (value: unknown, path: string) => T): T | null {
  return value === null ? null : read(value, path);
}

function string(value: unknown, path: string): string {
  if (typeof value !== 'string') throw invalid(`${path} must be text`);
  return value;
}

function name(value: unknown, path: string): string {
  const text = string(value, path);
  if (text.trim() === '') throw invalid(`${path} must not be empty`);
  return text;
}

function boolean(value: unknown, path: string): boolean {
  if (typeof value !== 'boolean') throw invalid(`${path} must be true or false`);
  return value;
}

function wholeNumber(value: unknown, path: string): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) {
    throw invalid(`${path} must be a whole number, 0 or more`);
  }
  return value;
}

function weightValue(value: unknown, path: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) throw invalid(`${path} must be a number, 0 or more`);
  return value;
}

function oneOf<T extends string>(value: unknown, path: string, options: readonly T[]): T {
  if (!(options as readonly unknown[]).includes(value)) throw invalid(`${path} must be one of ${options.join(', ')}`);
  return value as T;
}

/** An ISO 8601 UTC timestamp exactly as exports write it, so it reads back unchanged. */
function timestamp(value: unknown, path: string): Timestamp {
  const text = string(value, path);
  const date = new Date(text);
  if (Number.isNaN(date.getTime()) || date.toISOString() !== text) {
    throw invalid(`${path} must be a date and time like 2026-11-09T12:00:00.000Z`);
  }
  return text;
}

function readSettings(value: unknown, path: string): Backup['settings'] {
  const s = record(value, path, ['displayUnit', 'theme', 'defaultRestSeconds']);
  return {
    displayUnit: oneOf(s.displayUnit, field(path, 'displayUnit'), WEIGHT_UNITS),
    theme: oneOf(s.theme, field(path, 'theme'), THEMES),
    defaultRestSeconds: wholeNumber(s.defaultRestSeconds, field(path, 'defaultRestSeconds')),
  };
}

function readExercise(value: unknown, path: string): BackupExercise {
  const e = record(value, path, ['id', 'name', 'kind', 'builtIn', 'customised', 'archived', 'restSeconds', 'createdAt']);
  return {
    id: name(e.id, field(path, 'id')),
    name: name(e.name, field(path, 'name')),
    kind: oneOf(e.kind, field(path, 'kind'), EXERCISE_KINDS),
    builtIn: boolean(e.builtIn, field(path, 'builtIn')),
    customised: boolean(e.customised, field(path, 'customised')),
    archived: boolean(e.archived, field(path, 'archived')),
    restSeconds: nullable(e.restSeconds, field(path, 'restSeconds'), wholeNumber),
    createdAt: timestamp(e.createdAt, field(path, 'createdAt')),
  };
}

function readSetValues(value: Record<string, unknown>, path: string): BackupTargetSet {
  return {
    load: nullable(value.load, field(path, 'load'), (load, loadPath) => {
      const l = record(load, loadPath, ['value', 'unit']);
      return {
        value: weightValue(l.value, field(loadPath, 'value')),
        unit: oneOf(l.unit, field(loadPath, 'unit'), WEIGHT_UNITS),
      };
    }),
    reps: nullable(value.reps, field(path, 'reps'), wholeNumber),
    durationSeconds: nullable(value.durationSeconds, field(path, 'durationSeconds'), wholeNumber),
  };
}

function readTargetSet(value: unknown, path: string): BackupTargetSet {
  return readSetValues(record(value, path, ['load', 'reps', 'durationSeconds']), path);
}

function readRoutine(value: unknown, path: string): BackupRoutine {
  const r = record(value, path, ['id', 'name', 'builtIn', 'customised', 'archived', 'createdAt', 'exercises']);
  return {
    id: name(r.id, field(path, 'id')),
    name: name(r.name, field(path, 'name')),
    builtIn: boolean(r.builtIn, field(path, 'builtIn')),
    customised: boolean(r.customised, field(path, 'customised')),
    archived: boolean(r.archived, field(path, 'archived')),
    createdAt: timestamp(r.createdAt, field(path, 'createdAt')),
    exercises: list(r.exercises, field(path, 'exercises'), (routineExercise, routineExercisePath) => {
      const e = record(routineExercise, routineExercisePath, ['exerciseId', 'targetSets']);
      return {
        exerciseId: string(e.exerciseId, field(routineExercisePath, 'exerciseId')),
        targetSets: list(e.targetSets, field(routineExercisePath, 'targetSets'), readTargetSet),
      };
    }),
  };
}

function readSet(value: unknown, path: string): BackupSet {
  const s = record(value, path, ['load', 'reps', 'durationSeconds', 'isWarmUp', 'completedAt']);
  return {
    ...readSetValues(s, path),
    isWarmUp: boolean(s.isWarmUp, field(path, 'isWarmUp')),
    completedAt: nullable(s.completedAt, field(path, 'completedAt'), timestamp),
  };
}

function readWorkout(value: unknown, path: string): BackupWorkout {
  const w = record(value, path, ['id', 'name', 'routineId', 'startedAt', 'finishedAt', 'notes', 'restEndsAt', 'exercises']);
  const workout: BackupWorkout = {
    id: name(w.id, field(path, 'id')),
    name: name(w.name, field(path, 'name')),
    routineId: nullable(w.routineId, field(path, 'routineId'), string),
    startedAt: timestamp(w.startedAt, field(path, 'startedAt')),
    finishedAt: nullable(w.finishedAt, field(path, 'finishedAt'), timestamp),
    notes: nullable(w.notes, field(path, 'notes'), string),
    restEndsAt: nullable(w.restEndsAt, field(path, 'restEndsAt'), timestamp),
    exercises: list(w.exercises, field(path, 'exercises'), (workoutExercise, workoutExercisePath) => {
      const e = record(workoutExercise, workoutExercisePath, ['exerciseId', 'notes', 'sets']);
      return {
        exerciseId: string(e.exerciseId, field(workoutExercisePath, 'exerciseId')),
        notes: nullable(e.notes, field(workoutExercisePath, 'notes'), string),
        sets: list(e.sets, field(workoutExercisePath, 'sets'), readSet),
      };
    }),
  };
  // Timestamps are validated as canonical UTC ISO strings, so they compare correctly as text.
  if (workout.finishedAt !== null && workout.finishedAt < workout.startedAt) {
    throw invalid(`${field(path, 'finishedAt')} is before the Workout's start`);
  }
  if (workout.finishedAt !== null && workout.restEndsAt !== null) {
    throw invalid(`${field(path, 'restEndsAt')} must be null on a finished Workout, which has no Rest Timer`);
  }
  const sets = workout.exercises.flatMap((e) => e.sets.map((s) => ({ completedAt: optionalDate(s.completedAt) })));
  if (workoutState({ finishedAt: optionalDate(workout.finishedAt) }, sets) === 'beingEdited') {
    // Export never writes a Workout Being Edited, and a finished one stored with incomplete Sets would be trimmed on launch.
    const j = workout.exercises.findIndex((e) => e.sets.some((s) => s.completedAt === null));
    const k = workout.exercises[j].sets.findIndex((s) => s.completedAt === null);
    const setPath = `${field(path, 'exercises')}[${j}].sets[${k}]`;
    throw invalid(`${path} "${workout.name}" is finished but ${setPath} is not completed`);
  }
  return workout;
}

function uniqueIds(records: readonly { id: string }[], path: string): Set<string> {
  const ids = new Set<string>();
  records.forEach((r, index) => {
    if (ids.has(r.id)) throw invalid(`${path}[${index}].id repeats the id "${r.id}"`);
    ids.add(r.id);
  });
  return ids;
}

/** Ids are unique, references point at records in this Backup, and the app's own rules hold. */
function checkRelations(backup: Backup): void {
  const exerciseIds = uniqueIds(backup.exercises, 'exercises');
  const routineIds = uniqueIds(backup.routines, 'routines');
  uniqueIds(backup.workouts, 'workouts');

  backup.exercises.forEach((e, index) => checkCustomisedState(e, `exercises[${index}]`));
  backup.routines.forEach((r, index) => checkCustomisedState(r, `routines[${index}]`));

  backup.exercises.forEach((e, index) => {
    if (!e.archived && !isExerciseNameAvailable(e.name, backup.exercises.slice(0, index))) {
      throw invalid(`exercises[${index}].name "${e.name}" is already used by another active Exercise`);
    }
  });

  const checkExercise = (exerciseId: string, path: string) => {
    if (!exerciseIds.has(exerciseId)) throw invalid(`${path} "${exerciseId}" is not an Exercise in this backup`);
  };
  backup.routines.forEach((r, i) =>
    r.exercises.forEach((e, j) => checkExercise(e.exerciseId, `routines[${i}].exercises[${j}].exerciseId`)),
  );
  const kinds = new Map(backup.exercises.map((e) => [e.id, e.kind]));
  backup.workouts.forEach((w, i) => {
    if (w.routineId !== null && !routineIds.has(w.routineId)) {
      throw invalid(`workouts[${i}].routineId "${w.routineId}" is not a Routine in this backup`);
    }
    w.exercises.forEach((e, j) => {
      checkExercise(e.exerciseId, `workouts[${i}].exercises[${j}].exerciseId`);
      const kind = kinds.get(e.exerciseId)!;
      e.sets.forEach((set, k) => {
        if (set.completedAt !== null && !fitsKind(kind, set)) {
          throw invalid(`workouts[${i}].exercises[${j}].sets[${k}] is completed but its values don't fit its Exercise Kind`);
        }
      });
    });
  });

  if (backup.workouts.filter((w) => w.finishedAt === null).length > 1) {
    throw invalid('The backup has more than one Active Workout');
  }
}

/** An Exercise or Routine whose flags make sense together (see `isValidCustomisedState`). */
function checkCustomisedState(exerciseOrRoutine: CustomisedFlags & { name: string }, path: string): void {
  if (isValidCustomisedState(exerciseOrRoutine)) return;
  const problem = exerciseOrRoutine.builtIn ? 'is an Archived built-in but not Customised' : 'is custom but marked Customised';
  throw invalid(`${path} "${exerciseOrRoutine.name}" ${problem}`);
}

function deleteEverything(db: Database): void {
  db.delete(schema.sets).run();
  db.delete(schema.workoutExercises).run();
  db.delete(schema.workouts).run();
  db.delete(schema.targetSets).run();
  db.delete(schema.routineExercises).run();
  db.delete(schema.routines).run();
  db.delete(schema.exercises).run();
}

const date = (timestamp: string) => new Date(timestamp);
const optionalDate = (timestamp: string | null) => (timestamp === null ? null : new Date(timestamp));

function insertBackup(db: Database, backup: Backup): void {
  for (const e of backup.exercises) {
    db.insert(schema.exercises).values({ ...e, createdAt: date(e.createdAt) }).run();
  }

  for (const r of backup.routines) {
    const { exercises, ...routine } = r;
    db.insert(schema.routines).values({ ...routine, createdAt: date(r.createdAt) }).run();
    exercises.forEach((routineExercise, position) => {
      const routineExerciseId = newId();
      db.insert(schema.routineExercises)
        .values({ id: routineExerciseId, routineId: r.id, exerciseId: routineExercise.exerciseId, position })
        .run();
      routineExercise.targetSets.forEach((target: BackupTargetSet, setPosition) => {
        db.insert(schema.targetSets)
          .values({ id: newId(), routineExerciseId, position: setPosition, ...columnsOf(target) })
          .run();
      });
    });
  }

  for (const w of backup.workouts) {
    db.insert(schema.workouts)
      .values({
        id: w.id,
        name: w.name,
        routineId: w.routineId,
        startedAt: date(w.startedAt),
        finishedAt: optionalDate(w.finishedAt),
        notes: w.notes,
        restEndsAt: optionalDate(w.restEndsAt),
      })
      .run();
    w.exercises.forEach((workoutExercise, position) => {
      const workoutExerciseId = newId();
      db.insert(schema.workoutExercises)
        .values({ id: workoutExerciseId, workoutId: w.id, exerciseId: workoutExercise.exerciseId, position, notes: workoutExercise.notes })
        .run();
      workoutExercise.sets.forEach((set: BackupSet, setPosition) => {
        db.insert(schema.sets)
          .values({
            id: newId(),
            workoutExerciseId,
            position: setPosition,
            ...columnsOf(set),
            isWarmUp: set.isWarmUp,
            completedAt: optionalDate(set.completedAt),
          })
          .run();
      });
    });
  }
}
