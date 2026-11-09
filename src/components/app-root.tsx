import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import AppTabs from '@/components/app-tabs';
import type { Database } from '@/db/database';
import { DatabaseProvider } from '@/db/database-context';
import { useColorScheme } from '@/hooks/use-color-scheme';

/** Everything below the splash screen: the database, the theme and the tabs. Tests render it with an in-memory database. */
export function AppRoot({ db }: { db: Database }) {
  return (
    <DatabaseProvider db={db}>
      <ThemedApp />
    </DatabaseProvider>
  );
}

function ThemedApp() {
  const scheme = useColorScheme();
  return (
    <ThemeProvider value={scheme === 'dark' ? DarkTheme : DefaultTheme}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <AppTabs />
    </ThemeProvider>
  );
}
