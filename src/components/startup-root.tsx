import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppRoot } from '@/components/app-root';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import type { Startup } from '@/db/use-startup';
import { useTheme } from '@/hooks/use-theme';

/**
 * One view per startup state: a loading view while the database is prepared, the error if it
 * could not be, and the app once it is Ready. The theme setting lives in the database, so the
 * loading and failure views use the default colours.
 */
export function StartupRoot({ startup }: { startup: Startup }) {
  switch (startup.status) {
    case 'loading':
      return (
        <StartupMessage>
          <ActivityIndicator />
          <ThemedText themeColor="textSecondary">Opening your data…</ThemedText>
        </StartupMessage>
      );
    case 'failed':
      return (
        <StartupMessage>
          <ThemedText selectable>Could not open the database: {startup.error.message}</ThemedText>
        </StartupMessage>
      );
    case 'ready':
      return <AppRoot db={startup.db} />;
  }
}

function StartupMessage({ children }: { children: ReactNode }) {
  const colors = useTheme();
  return <View style={[styles.message, { backgroundColor: colors.background }]}>{children}</View>;
}

const styles = StyleSheet.create({
  message: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: Spacing.three, padding: Spacing.four },
});
