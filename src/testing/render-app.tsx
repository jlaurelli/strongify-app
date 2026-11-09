import { renderRouter } from 'expo-router/testing-library';

import { AppRoot } from '@/components/app-root';
import type { Database } from '@/db/database';

/** Renders the real routes at `initialUrl`, backed by `db` instead of the on-device database. */
export function renderApp(db: Database, initialUrl = '/') {
  return renderRouter(
    { appDir: 'src/app', overrides: { _layout: () => <AppRoot db={db} /> } },
    { initialUrl },
  );
}
