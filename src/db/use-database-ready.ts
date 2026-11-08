import { migrate } from 'drizzle-orm/expo-sqlite/migrator';
import { useEffect, useState } from 'react';

import { db } from './client';
import migrations from './migrations/migrations';
import { syncBuiltIns } from './seed';

let preparation: Promise<void> | undefined;

/** Runs migrations, then syncs the built-in catalog. Happens once per app launch. */
export function prepareDatabase(): Promise<void> {
  preparation ??= migrate(db, migrations).then(() => syncBuiltIns(db));
  return preparation;
}

export function useDatabaseReady(): { ready: boolean; error?: Error } {
  const [state, setState] = useState<{ ready: boolean; error?: Error }>({ ready: false });

  useEffect(() => {
    let mounted = true;
    prepareDatabase().then(
      () => mounted && setState({ ready: true }),
      (error: Error) => mounted && setState({ ready: false, error }),
    );
    return () => {
      mounted = false;
    };
  }, []);

  return state;
}
