import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';

import { ROOT_STACK_SETTINGS, StartupRoot } from '@/components/app-root';
import { useDatabaseReady } from '@/db/use-database-ready';

SplashScreen.preventAutoHideAsync();

export const unstable_settings = ROOT_STACK_SETTINGS;

export default function RootLayout() {
  const startup = useDatabaseReady();

  // The native splash screen stays up while the database is prepared.
  useEffect(() => {
    if (startup.status !== 'loading') SplashScreen.hideAsync();
  }, [startup.status]);

  return <StartupRoot startup={startup} />;
}
