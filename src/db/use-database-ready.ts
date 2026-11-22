import { migrate } from 'drizzle-orm/expo-sqlite/migrator';
import { useEffect, useState } from 'react';

import { db } from './client';
import type { Database } from './database';
import migrations from './migrations/migrations';
import { syncBuiltIns } from './seed';
import { tidyAbandonedEdits } from './workouts';

let preparation: Promise<void> | undefined;

/**
 * Runs migrations, syncs the built-in catalog, and tidies finished Workouts whose edit was
 * abandoned when the app was last closed. Happens once per app launch.
 */
export function prepareDatabase(): Promise<void> {
  preparation ??= migrate(db, migrations).then(() => {
    syncBuiltIns(db);
    tidyAbandonedEdits(db);
  });
  return preparation;
}

/** App startup: the database is being prepared, is ready to use, or could not be prepared. */
export type Startup = { status: 'loading' } | { status: 'ready'; db: Database } | { status: 'failed'; error: Error };

/** Where app startup is: Loading until the on-device Database is prepared, then Ready or Failed. */
export function useDatabaseReady(): Startup {
  const [state, setState] = useState<Startup>({ status: 'loading' });

  useEffect(() => {
    let mounted = true;
    prepareDatabase().then(
      () => mounted && setState({ status: 'ready', db }),
      (error: Error) => mounted && setState({ status: 'failed', error }),
    );
    return () => {
      mounted = false;
    };
  }, []);

  return state;
}
