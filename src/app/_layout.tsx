import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { Text, View } from 'react-native';

import { AppRoot } from '@/components/app-root';
import { db } from '@/db/client';
import { useDatabaseReady } from '@/db/use-database-ready';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const database = useDatabaseReady();

  useEffect(() => {
    if (database.ready || database.error) SplashScreen.hideAsync();
  }, [database.ready, database.error]);

  if (database.error) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', padding: 24, backgroundColor: '#000000' }}>
        <Text selectable style={{ color: '#ffffff' }}>
          Could not open the database: {database.error.message}
        </Text>
      </View>
    );
  }

  // The native splash screen stays up until the database is ready.
  if (!database.ready) return null;

  return <AppRoot db={db} />;
}
