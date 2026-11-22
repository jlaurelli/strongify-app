import { asc } from 'drizzle-orm';

import type { ExerciseKind } from '@/domain/exercise';
import { workoutState } from '@/domain/workout-state';

import type { Database } from './database';
import * as schema from './schema';
import { valuesOf, type SetValues } from './set-values';
import { getSettings } from './settings';

export const BACKUP_FORMAT = 'strongify-backup';
export const BACKUP_VERSION = 1;

/** A moment as an ISO 8601 UTC string with milliseconds, e.g. "2026-11-09T12:00:00.000Z". */
export type Timestamp = string;

export type BackupExercise = {
  id: string;
  name: string;
  kind: ExerciseKind;
  builtIn: boolean;
  customised: boolean;
  archived: boolean;
  restSeconds: number | null;
  createdAt: Timestamp;
};

/** A Target Set's planned values. `load` is the weight, or the Added Load, exactly as entered (ADR 0002). */
export type BackupTargetSet = SetValues;

export type BackupRoutine = {
  id: string;
  name: string;
  builtIn: boolean;
  customised: boolean;
  archived: boolean;
  createdAt: Timestamp;
  /** In order. */
  exercises: { exerciseId: string; targetSets: BackupTargetSet[] }[];
};

/** A logged Set; `load` exactly as entered (ADR 0002). `completedAt` is null only in the Active Workout. */
export type BackupSet = SetValues & { isWarmUp: boolean; completedAt: Timestamp | null };

export type BackupWorkout = {
  id: string;
  name: string;
  routineId: string | null;
  startedAt: Timestamp;
  /** Null for the Active Workout. */
  finishedAt: Timestamp | null;
  notes: string | null;
  restEndsAt: Timestamp | null;
  /** In order, each with its Sets in order. */
  exercises: { exerciseId: string; notes: string | null; sets: BackupSet[] }[];
};

export type Backup = {
  format: typeof BACKUP_FORMAT;
  version: typeof BACKUP_VERSION;
  exportedAt: Timestamp;
  settings: { displayUnit: 'kg' | 'lb'; theme: 'dark' | 'light' | 'system'; defaultRestSeconds: number };
  exercises: BackupExercise[];
  routines: BackupRoutine[];
  workouts: BackupWorkout[];
};

export function exportBackup(db: Database, now: Date): Backup {
  const { displayUnit, theme, defaultRestSeconds } = getSettings(db);
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    settings: { displayUnit, theme, defaultRestSeconds },
    exercises: exportExercises(db),
    routines: exportRoutines(db),
    workouts: exportWorkouts(db),
  };
}

const iso = (date: Date | null) => date?.toISOString() ?? null;

function exportExercises(db: Database): BackupExercise[] {
  return db
    .select()
    .from(schema.exercises)
    .orderBy(asc(schema.exercises.id))
    .all()
    .map((e) => ({
      id: e.id,
      name: e.name,
      kind: e.kind,
      builtIn: e.builtIn,
      customised: e.customised,
      archived: e.archived,
      restSeconds: e.restSeconds,
      createdAt: e.createdAt.toISOString(),
    }));
}

function exportRoutines(db: Database): BackupRoutine[] {
  const routineExercises = db.select().from(schema.routineExercises).orderBy(asc(schema.routineExercises.position)).all();
  const targets = db.select().from(schema.targetSets).orderBy(asc(schema.targetSets.position)).all();

  return db
    .select()
    .from(schema.routines)
    .orderBy(asc(schema.routines.id))
    .all()
    .map((r) => ({
      id: r.id,
      name: r.name,
      builtIn: r.builtIn,
      customised: r.customised,
      archived: r.archived,
      createdAt: r.createdAt.toISOString(),
      exercises: routineExercises
        .filter((routineExercise) => routineExercise.routineId === r.id)
        .map((routineExercise) => ({
          exerciseId: routineExercise.exerciseId,
          targetSets: targets.filter((t) => t.routineExerciseId === routineExercise.id).map(valuesOf),
        })),
    }));
}

/**
 * Every Workout. One that is Being Edited is written as leaving the editor would save it, with
 * only its completed Sets, and left out when nothing is completed, so import never refuses it.
 */
function exportWorkouts(db: Database): BackupWorkout[] {
  const workoutExercises = db.select().from(schema.workoutExercises).orderBy(asc(schema.workoutExercises.position)).all();
  const setRows = db.select().from(schema.sets).orderBy(asc(schema.sets.position)).all();

  return db
    .select()
    .from(schema.workouts)
    .orderBy(asc(schema.workouts.startedAt), asc(schema.workouts.id))
    .all()
    .flatMap((w) => {
      let exercises = workoutExercises
        .filter((workoutExercise) => workoutExercise.workoutId === w.id)
        .map((workoutExercise) => ({
          workoutExercise,
          sets: setRows.filter((s) => s.workoutExerciseId === workoutExercise.id),
        }));
      if (workoutState(w, exercises.flatMap((e) => e.sets)) === 'beingEdited') {
        exercises = exercises
          .map((e) => ({ ...e, sets: e.sets.filter((s) => s.completedAt !== null) }))
          .filter((e) => e.sets.length > 0);
        if (exercises.length === 0) return [];
      }
      return [
        {
          id: w.id,
          name: w.name,
          routineId: w.routineId,
          startedAt: w.startedAt.toISOString(),
          finishedAt: iso(w.finishedAt),
          notes: w.notes,
          restEndsAt: iso(w.restEndsAt),
          exercises: exercises.map(({ workoutExercise, sets }) => ({
            exerciseId: workoutExercise.exerciseId,
            notes: workoutExercise.notes,
            sets: sets.map((s) => ({ ...valuesOf(s), isWarmUp: s.isWarmUp, completedAt: iso(s.completedAt) })),
          })),
        },
      ];
    });
}
