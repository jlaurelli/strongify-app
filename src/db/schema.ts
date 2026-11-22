import { sql } from 'drizzle-orm';
import { check, index, integer, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

import type { ExerciseKind } from '@/domain/exercise';
import type { WeightUnit } from '@/domain/weight';

const EXERCISE_KINDS = ['weightReps', 'bodyweightReps', 'weightedBodyweight', 'duration'] as const satisfies readonly ExerciseKind[];
const WEIGHT_UNITS = ['kg', 'lb'] as const satisfies readonly WeightUnit[];

const id = () => text('id').primaryKey();
const createdAt = () => integer('created_at', { mode: 'timestamp_ms' }).notNull().default(sql`(unixepoch('subsec') * 1000)`);

const setColumns = () => ({
  position: integer('position').notNull(),
  loadValue: real('load_value'),
  loadUnit: text('load_unit', { enum: WEIGHT_UNITS }),
  reps: integer('reps'),
  durationSeconds: integer('duration_seconds'),
});

export const settings = sqliteTable(
  'settings',
  {
    id: integer('id').primaryKey().default(1),
    displayUnit: text('display_unit', { enum: WEIGHT_UNITS }).notNull().default('kg'),
    theme: text('theme', { enum: ['dark', 'light', 'system'] }).notNull().default('dark'),
    defaultRestSeconds: integer('default_rest_seconds').notNull().default(180),
  },
  (t) => [check('settings_single_row', sql`${t.id} = 1`)],
);

export const exercises = sqliteTable(
  'exercises',
  {
    id: id(),
    name: text('name').notNull(),
    kind: text('kind', { enum: EXERCISE_KINDS }).notNull(),
    builtIn: integer('built_in', { mode: 'boolean' }).notNull().default(false),
    customised: integer('customised', { mode: 'boolean' }).notNull().default(false),
    archived: integer('archived', { mode: 'boolean' }).notNull().default(false),
    restSeconds: integer('rest_seconds'),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('exercises_active_name_unique')
      .on(sql`lower(trim(${t.name}))`)
      .where(sql`${t.archived} = 0`),
  ],
);

export const routines = sqliteTable('routines', {
  id: id(),
  name: text('name').notNull(),
  builtIn: integer('built_in', { mode: 'boolean' }).notNull().default(false),
  customised: integer('customised', { mode: 'boolean' }).notNull().default(false),
  archived: integer('archived', { mode: 'boolean' }).notNull().default(false),
  createdAt: createdAt(),
});

export const routineExercises = sqliteTable(
  'routine_exercises',
  {
    id: id(),
    routineId: text('routine_id').notNull().references(() => routines.id, { onDelete: 'cascade' }),
    exerciseId: text('exercise_id').notNull().references(() => exercises.id, { onDelete: 'restrict' }),
    position: integer('position').notNull(),
  },
  (t) => [index('routine_exercises_routine_idx').on(t.routineId, t.position)],
);

export const targetSets = sqliteTable(
  'target_sets',
  {
    id: id(),
    routineExerciseId: text('routine_exercise_id')
      .notNull()
      .references(() => routineExercises.id, { onDelete: 'cascade' }),
    ...setColumns(),
  },
  (t) => [index('target_sets_routine_exercise_idx').on(t.routineExerciseId, t.position)],
);

export const workouts = sqliteTable(
  'workouts',
  {
    id: id(),
    name: text('name').notNull(),
    routineId: text('routine_id').references(() => routines.id, { onDelete: 'set null' }),
    startedAt: integer('started_at', { mode: 'timestamp_ms' }).notNull(),
    finishedAt: integer('finished_at', { mode: 'timestamp_ms' }),
    notes: text('notes'),
    restEndsAt: integer('rest_ends_at', { mode: 'timestamp_ms' }),
  },
  (t) => [
    uniqueIndex('workouts_single_active').on(sql`(1)`).where(sql`${t.finishedAt} is null`),
    index('workouts_started_at_idx').on(t.startedAt),
  ],
);

export const workoutExercises = sqliteTable(
  'workout_exercises',
  {
    id: id(),
    workoutId: text('workout_id').notNull().references(() => workouts.id, { onDelete: 'cascade' }),
    exerciseId: text('exercise_id').notNull().references(() => exercises.id, { onDelete: 'restrict' }),
    position: integer('position').notNull(),
    notes: text('notes'),
  },
  (t) => [
    index('workout_exercises_workout_idx').on(t.workoutId, t.position),
    index('workout_exercises_exercise_idx').on(t.exerciseId),
  ],
);

export const sets = sqliteTable(
  'sets',
  {
    id: id(),
    workoutExerciseId: text('workout_exercise_id')
      .notNull()
      .references(() => workoutExercises.id, { onDelete: 'cascade' }),
    ...setColumns(),
    isWarmUp: integer('is_warm_up', { mode: 'boolean' }).notNull().default(false),
    completedAt: integer('completed_at', { mode: 'timestamp_ms' }),
  },
  (t) => [index('sets_workout_exercise_idx').on(t.workoutExerciseId, t.position)],
);
