import { asc, eq, isNotNull } from 'drizzle-orm';

import { localDate } from '@/domain/local-date';

import type { Database } from './database';
import * as schema from './schema';

const HEADER = ['date', 'workout', 'exercise', 'set_number', 'warm_up', 'weight', 'unit', 'reps', 'duration_seconds'];

/**
 * Every completed Set as CSV (RFC 4180, CRLF line endings), one row per Set, in Workout
 * and Set order. The date is the Workout's start date on this phone; weights keep the
 * value and unit as entered (ADR 0002). set_number is the Set's position among all its
 * Exercise's Sets, Warm-up Sets included (the warm_up column flags them), counting from 1.
 */
export function exportSetsCsv(db: Database): string {
  const rows = db
    .select({
      startedAt: schema.workouts.startedAt,
      workout: schema.workouts.name,
      exercise: schema.exercises.name,
      position: schema.sets.position,
      isWarmUp: schema.sets.isWarmUp,
      loadValue: schema.sets.loadValue,
      loadUnit: schema.sets.loadUnit,
      reps: schema.sets.reps,
      durationSeconds: schema.sets.durationSeconds,
    })
    .from(schema.sets)
    .innerJoin(schema.workoutExercises, eq(schema.sets.workoutExerciseId, schema.workoutExercises.id))
    .innerJoin(schema.workouts, eq(schema.workoutExercises.workoutId, schema.workouts.id))
    .innerJoin(schema.exercises, eq(schema.workoutExercises.exerciseId, schema.exercises.id))
    .where(isNotNull(schema.sets.completedAt))
    .orderBy(
      asc(schema.workouts.startedAt),
      asc(schema.workouts.id),
      asc(schema.workoutExercises.position),
      asc(schema.sets.position),
    )
    .all();

  const lines = rows.map((r) => [
    localDate(r.startedAt),
    r.workout,
    r.exercise,
    r.position + 1,
    r.isWarmUp,
    r.loadUnit === null ? null : r.loadValue,
    r.loadValue === null ? null : r.loadUnit,
    r.reps,
    r.durationSeconds,
  ]);
  return [HEADER, ...lines].map((fields) => fields.map(csvField).join(',') + '\r\n').join('');
}

function csvField(value: string | number | boolean | null): string {
  if (value === null) return '';
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}
