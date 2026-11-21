// Writes src/db/testing/migration-fixtures/<newest migration>.sql: the newest
// existing fixture, upgraded through every later migration, dumped as INSERTs.
// Run it before adding a migration, so the upgrade test covers the schema that
// installed apps have now (see src/db/__tests__/migrations.test.ts).
const Sqlite = require('better-sqlite3');
const { drizzle } = require('drizzle-orm/better-sqlite3');
const { migrate } = require('drizzle-orm/better-sqlite3/migrator');
const fs = require('fs');
const os = require('os');
const path = require('path');

const MIGRATIONS = path.join(__dirname, '../src/db/migrations');
const FIXTURES = path.join(__dirname, '../src/db/testing/migration-fixtures');

/** The rows of every app table, as INSERT statements in a stable order. */
function dumpRows(sqlite) {
  const tables = sqlite
    .prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '__drizzle%' ORDER BY name",
    )
    .pluck()
    .all();
  const lines = [];
  for (const table of tables) {
    const columns = sqlite.prepare(`PRAGMA table_info("${table}")`).all().map((c) => c.name);
    const rows = sqlite.prepare(`SELECT * FROM "${table}" ORDER BY rowid`).raw().all();
    for (const row of rows) {
      lines.push(
        `INSERT INTO "${table}" (${columns.map((c) => `"${c}"`).join(', ')}) VALUES (${row.map(literal).join(', ')});`,
      );
    }
  }
  return lines.join('\n') + '\n';
}

function literal(value) {
  if (value === null) return 'NULL';
  if (typeof value === 'number' || typeof value === 'bigint') return String(value);
  if (Buffer.isBuffer(value)) return `X'${value.toString('hex')}'`;
  return `'${String(value).replace(/'/g, "''")}'`;
}

function main() {
  const journal = JSON.parse(fs.readFileSync(path.join(MIGRATIONS, 'meta/_journal.json'), 'utf8'));
  const tags = journal.entries.map((e) => e.tag);
  const newest = tags[tags.length - 1];
  const fixtures = fs
    .readdirSync(FIXTURES)
    .filter((f) => f.endsWith('.sql'))
    .map((f) => f.slice(0, -'.sql'.length))
    .filter((t) => tags.includes(t))
    .sort();
  const from = fixtures[fixtures.length - 1];
  if (!from) throw new Error(`No fixture in ${FIXTURES} to start from`);
  if (from === newest) {
    console.log(`${newest}.sql already exists`);
    return;
  }

  const upTo = fs.mkdtempSync(path.join(os.tmpdir(), 'strongify-migrations-'));
  const entries = journal.entries.slice(0, tags.indexOf(from) + 1);
  fs.mkdirSync(path.join(upTo, 'meta'));
  fs.writeFileSync(path.join(upTo, 'meta/_journal.json'), JSON.stringify({ ...journal, entries }));
  for (const entry of entries) {
    fs.copyFileSync(path.join(MIGRATIONS, `${entry.tag}.sql`), path.join(upTo, `${entry.tag}.sql`));
  }

  const sqlite = new Sqlite(':memory:');
  sqlite.pragma('foreign_keys = ON');
  const db = drizzle(sqlite);
  migrate(db, { migrationsFolder: upTo });
  sqlite.transaction(() => {
    sqlite.pragma('defer_foreign_keys = ON');
    sqlite.exec(fs.readFileSync(path.join(FIXTURES, `${from}.sql`), 'utf8'));
  })();
  migrate(db, { migrationsFolder: MIGRATIONS });

  fs.writeFileSync(path.join(FIXTURES, `${newest}.sql`), dumpRows(sqlite));
  console.log(`Wrote ${newest}.sql from ${from}.sql. Give rows realistic values for anything stored since then, and commit it.`);
}

main();
