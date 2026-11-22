import { renderRouter } from 'expo-router/testing-library';

import { ROOT_STACK_SETTINGS, StartupRoot } from '@/components/app-root';
import type { Database } from '@/db/database';
import type { Startup } from '@/db/use-database-ready';

/**
 * Renders the real routes at `initialUrl`, backed by `db` instead of the on-device database.
 * Pass a Startup instead of a Database to render the app in that startup state.
 */
export function renderApp(db: Database | Startup, initialUrl = '/') {
  const startup: Startup = 'status' in db ? db : { status: 'ready', db };
  return renderRouter(
    {
      appDir: 'src/app',
      overrides: { _layout: { default: () => <StartupRoot startup={startup} />, unstable_settings: ROOT_STACK_SETTINGS } },
    },
    { initialUrl },
  );
}
