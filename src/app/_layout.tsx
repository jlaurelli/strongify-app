import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';

import { ROOT_STACK_SETTINGS } from '@/components/app-root';
import { StartupRoot } from '@/components/startup-root';
import { useStartup } from '@/db/use-startup';

SplashScreen.preventAutoHideAsync();

export const unstable_settings = ROOT_STACK_SETTINGS;

export default function RootLayout() {
  const startup = useStartup();

  // The native splash screen stays up while the database is prepared.
  useEffect(() => {
    if (startup.status !== 'loading') SplashScreen.hideAsync();
  }, [startup.status]);

  return <StartupRoot startup={startup} />;
}
