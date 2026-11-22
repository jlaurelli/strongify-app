import { fixtureTags, migrationTags, openFixture, saveFixture, upgradeToLatest } from '../src/db/testing/upgrade-database';

const tags = migrationTags();
const newest = tags[tags.length - 1];
const from = fixtureTags()
  .filter((tag) => tags.includes(tag))
  .at(-1);

if (!from) throw new Error('No fixture in src/db/testing/migration-fixtures to start from');
if (from === newest) {
  console.log(`${newest}.sql already exists`);
} else {
  const db = openFixture(from);
  upgradeToLatest(db);
  saveFixture(db, newest);
  console.log(`Wrote ${newest}.sql from ${from}.sql. Give rows realistic values for anything stored since then, and commit it.`);
}
