import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';

import type * as schema from './schema';

export type Database = BaseSQLiteDatabase<'sync', any, typeof schema>;

export type SettingsRow = typeof schema.settings.$inferSelect;
export type ExerciseRow = typeof schema.exercises.$inferSelect;
export type RoutineRow = typeof schema.routines.$inferSelect;
export type WorkoutRow = typeof schema.workouts.$inferSelect;
export type SetRow = typeof schema.sets.$inferSelect;
