import { renderRouter } from 'expo-router/testing-library';
import type { ReactElement } from 'react';

import { AppRoot, ROOT_STACK_SETTINGS } from '@/components/app-root';
import { StartupRoot } from '@/components/startup-root';
import type { Database } from '@/db/database';
import type { Startup } from '@/db/use-startup';

export function renderApp(db: Database, initialUrl = '/') {
  return renderRoutes(<AppRoot db={db} />, initialUrl);
}

export function renderStartup(startup: Startup) {
  return renderRoutes(<StartupRoot startup={startup} />, '/');
}

function renderRoutes(root: ReactElement, initialUrl: string) {
  return renderRouter(
    { appDir: 'src/app', overrides: { _layout: { default: () => root, unstable_settings: ROOT_STACK_SETTINGS } } },
    { initialUrl },
  );
}
