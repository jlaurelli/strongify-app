import Sqlite from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import fs from 'fs';
import os from 'os';
import path from 'path';

import * as schema from '../schema';

const MIGRATIONS = path.join(__dirname, '../migrations');
const FIXTURES = path.join(__dirname, 'migration-fixtures');

type Journal = { entries: { idx: number; tag: string }[] };

function readJournal(): Journal {
  return JSON.parse(fs.readFileSync(path.join(MIGRATIONS, 'meta/_journal.json'), 'utf8'));
}

/** Every migration's tag, oldest first, e.g. "0000_initial_schema". */
export function migrationTags(): string[] {
  return readJournal().entries.map((e) => e.tag);
}

/** The migrations that have a fixture: a database's rows as the app stored them at that migration. */
export function fixtureTags(): string[] {
  return fs
    .readdirSync(FIXTURES)
    .filter((file) => file.endsWith('.sql'))
    .map((file) => file.slice(0, -'.sql'.length))
    .sort();
}

/**
 * A database as an installed app left it at migration `tag`, holding that migration's fixture.
 * Migrations are applied the way the app applies them, with foreign keys on.
 */
export function openFixture(tag: string) {
  const sqlite = new Sqlite(':memory:');
  sqlite.pragma('foreign_keys = ON');
  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: migrationsUpTo(tag) });

  const rows = fs.readFileSync(path.join(FIXTURES, `${tag}.sql`), 'utf8');
  sqlite.transaction(() => {
    // Rows are dumped table by table, so references are checked once all are in.
    sqlite.pragma('defer_foreign_keys = ON');
    sqlite.exec(rows);
  })();
  return db;
}

/** Applies every migration the database has not had yet, as an app update does on launch. */
export function upgradeToLatest(db: ReturnType<typeof openFixture>): void {
  migrate(db, { migrationsFolder: MIGRATIONS });
}

/** A copy of the migrations folder that stops at `tag`. */
function migrationsUpTo(tag: string): string {
  const journal = readJournal();
  const last = journal.entries.findIndex((e) => e.tag === tag);
  if (last === -1) throw new Error(`No migration called ${tag}`);
  const entries = journal.entries.slice(0, last + 1);

  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'strongify-migrations-'));
  fs.mkdirSync(path.join(folder, 'meta'));
  fs.writeFileSync(path.join(folder, 'meta/_journal.json'), JSON.stringify({ ...journal, entries }));
  for (const entry of entries) {
    fs.copyFileSync(path.join(MIGRATIONS, `${entry.tag}.sql`), path.join(folder, `${entry.tag}.sql`));
  }
  return folder;
}
