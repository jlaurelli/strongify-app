import { migrate } from 'drizzle-orm/expo-sqlite/migrator';
import { useEffect, useState } from 'react';

import { db } from './client';
import type { Database } from './database';
import migrations from './migrations/migrations';
import { syncBuiltIns } from './seed';

let preparation: Promise<void> | undefined;

/** Runs migrations, then syncs the built-in catalog. Happens once per app launch. */
export function prepareDatabase(): Promise<void> {
  preparation ??= migrate(db, migrations).then(() => syncBuiltIns(db));
  return preparation;
}

type DatabaseState = { db?: Database; error?: Error };

/** The on-device Database once it is migrated and seeded, or the error that stopped it. */
export function useDatabaseReady(): DatabaseState {
  const [state, setState] = useState<DatabaseState>({});

  useEffect(() => {
    let mounted = true;
    prepareDatabase().then(
      () => mounted && setState({ db }),
      (error: Error) => mounted && setState({ error }),
    );
    return () => {
      mounted = false;
    };
  }, []);

  return state;
}
