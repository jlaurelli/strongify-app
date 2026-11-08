import { eq } from 'drizzle-orm';

import type { Database, SettingsRow } from './database';
import * as schema from './schema';

export function getSettings(db: Database): SettingsRow {
  const row = db.select().from(schema.settings).get();
  if (!row) throw new Error('Settings row missing: syncBuiltIns has not run');
  return row;
}

export function updateSettings(db: Database, patch: Partial<Omit<SettingsRow, 'id'>>): void {
  db.update(schema.settings).set(patch).where(eq(schema.settings.id, 1)).run();
}
