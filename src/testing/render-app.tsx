import { renderRouter } from 'expo-router/testing-library';

import { AppRoot, ROOT_STACK_SETTINGS } from '@/components/app-root';
import type { Database } from '@/db/database';

/** Renders the real routes at `initialUrl`, backed by `db` instead of the on-device database. */
export function renderApp(db: Database, initialUrl = '/') {
  return renderRouter(
    { appDir: 'src/app', overrides: { _layout: { default: () => <AppRoot db={db} />, unstable_settings: ROOT_STACK_SETTINGS } } },
    { initialUrl },
  );
}
