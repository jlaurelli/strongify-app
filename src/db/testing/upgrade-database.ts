import Sqlite from 'better-sqlite3';
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import fs from 'fs';
import os from 'os';
import path from 'path';

import * as schema from '../schema';

// A fixture is migration-fixtures/<migration tag>.sql: every app table's rows, as INSERT statements,
// as an installed app stored them at that migration. src/db/__tests__/migrations.test.ts upgrades
// each one; scripts/snapshot-migration-fixture.ts writes a new one before a migration is added.

const MIGRATIONS = path.join(__dirname, '../migrations');
const FIXTURES = path.join(__dirname, 'migration-fixtures');

/**
 * An in-memory database opened from a fixture. Drizzle's migrator needs the better-sqlite3 driver,
 * so this is narrower than `Database`; it can still be passed wherever a `Database` is expected.
 */
export type FixtureDatabase = BetterSQLite3Database<typeof schema> & { $client: Sqlite.Database };

type Journal = { entries: { idx: number; tag: string }[] };

function readJournal(): Journal {
  return JSON.parse(fs.readFileSync(path.join(MIGRATIONS, 'meta/_journal.json'), 'utf8'));
}

/** Every migration's tag, oldest first, e.g. "0000_initial_schema". */
export function migrationTags(): string[] {
  return readJournal().entries.map((e) => e.tag);
}

/** The migrations that have a fixture, oldest first. */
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
export function openFixture(tag: string): FixtureDatabase {
  const sqlite = new Sqlite(':memory:');
  sqlite.pragma('foreign_keys = ON');
  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: migrationsUpTo(tag) });

  const rows = fs.readFileSync(fixturePath(tag), 'utf8');
  sqlite.transaction(() => {
    // Rows are written table by table, so references are checked once all are in.
    sqlite.pragma('defer_foreign_keys = ON');
    sqlite.exec(rows);
  })();
  return db;
}

/** Applies every migration the database has not had yet, as an app update does on launch. */
export function upgradeToLatest(db: FixtureDatabase): void {
  migrate(db, { migrationsFolder: MIGRATIONS });
}

/** Writes the database's rows as the fixture for migration `tag`, replacing any already there. */
export function saveFixture(db: FixtureDatabase, tag: string): void {
  fs.writeFileSync(fixturePath(tag), dumpRows(db.$client));
}

function fixturePath(tag: string): string {
  return path.join(FIXTURES, `${tag}.sql`);
}

/** The rows of every app table, as INSERT statements in a stable order. */
function dumpRows(sqlite: Sqlite.Database): string {
  const tables = sqlite
    .prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '__drizzle%' ORDER BY name",
    )
    .pluck()
    .all() as string[];
  const lines: string[] = [];
  for (const table of tables) {
    const columns = (sqlite.prepare(`PRAGMA table_info("${table}")`).all() as { name: string }[]).map((c) => c.name);
    const rows = sqlite.prepare(`SELECT * FROM "${table}" ORDER BY rowid`).raw().all() as unknown[][];
    for (const row of rows) {
      lines.push(
        `INSERT INTO "${table}" (${columns.map((c) => `"${c}"`).join(', ')}) VALUES (${row.map(literal).join(', ')});`,
      );
    }
  }
  return lines.join('\n') + '\n';
}

function literal(value: unknown): string {
  if (value === null) return 'NULL';
  if (typeof value === 'number' || typeof value === 'bigint') return String(value);
  if (Buffer.isBuffer(value)) return `X'${value.toString('hex')}'`;
  return `'${String(value).replace(/'/g, "''")}'`;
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
