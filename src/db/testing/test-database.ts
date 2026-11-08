import Sqlite from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import path from 'path';

import * as schema from '../schema';
import { syncBuiltIns } from '../seed';

/** A fresh in-memory database with the app's real migrations applied. */
export function createTestDatabase() {
  const sqlite = new Sqlite(':memory:');
  sqlite.pragma('foreign_keys = ON');
  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: path.join(__dirname, '../migrations') });
  return db;
}

/** A test database with settings and the built-in catalog loaded, as after first launch. */
export function createSeededTestDatabase() {
  const db = createTestDatabase();
  syncBuiltIns(db);
  return db;
}
