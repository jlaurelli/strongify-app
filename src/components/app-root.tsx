import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import AppTabs from '@/components/app-tabs';
import type { Database } from '@/db/database';
import { DatabaseProvider } from '@/components/database-provider';
import { useAppColorScheme } from '@/hooks/use-app-color-scheme';
import { ColorSchemeContext } from '@/hooks/use-theme';

/** Everything below the splash screen: the database, the theme and the tabs. Tests render it with an in-memory database. */
export function AppRoot({ db }: { db: Database }) {
  return (
    <DatabaseProvider db={db}>
      <ThemedApp />
    </DatabaseProvider>
  );
}

function ThemedApp() {
  const scheme = useAppColorScheme();
  return (
    <ColorSchemeContext value={scheme}>
      <ThemeProvider value={scheme === 'dark' ? DarkTheme : DefaultTheme}>
        <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
        <AppTabs />
      </ThemeProvider>
    </ColorSchemeContext>
  );
}
