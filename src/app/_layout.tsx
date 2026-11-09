import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { Text, View } from 'react-native';

import { AppRoot, ROOT_STACK_SETTINGS } from '@/components/app-root';
import { Colors } from '@/constants/theme';
import { useDatabaseReady } from '@/db/use-database-ready';

SplashScreen.preventAutoHideAsync();

export const unstable_settings = ROOT_STACK_SETTINGS;

export default function RootLayout() {
  const database = useDatabaseReady();

  useEffect(() => {
    if (database.db || database.error) SplashScreen.hideAsync();
  }, [database.db, database.error]);

  if (database.error) {
    // The theme setting lives in the database, so this screen uses the default dark colours.
    return (
      <View style={{ flex: 1, justifyContent: 'center', padding: 24, backgroundColor: Colors.dark.background }}>
        <Text selectable style={{ color: Colors.dark.text }}>
          Could not open the database: {database.error.message}
        </Text>
      </View>
    );
  }

  // The native splash screen stays up until the database is ready.
  if (!database.db) return null;

  return <AppRoot db={database.db} />;
}
