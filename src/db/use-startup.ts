import { migrate } from 'drizzle-orm/expo-sqlite/migrator';
import { useEffect, useState } from 'react';

import { db } from './client';
import type { Database } from './database';
import migrations from './migrations/migrations';
import { syncBuiltIns } from './seed';
import { tidyAbandonedEdits } from './workouts';

let preparation: Promise<void> | undefined;

export function prepareDatabase(): Promise<void> {
  preparation ??= migrate(db, migrations).then(() => {
    syncBuiltIns(db);
    tidyAbandonedEdits(db);
  });
  return preparation;
}

export type Startup = { status: 'loading' } | { status: 'ready'; db: Database } | { status: 'failed'; error: Error };

export function useStartup(): Startup {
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
