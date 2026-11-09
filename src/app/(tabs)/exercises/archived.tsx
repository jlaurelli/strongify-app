import { Stack } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { useRead } from '@/components/database-provider';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { listExercises, unarchiveExercise } from '@/db/exercises';
import { useAction } from '@/hooks/use-action';

export default function ArchivedExercisesScreen() {
  const archived = useRead((db) => listExercises(db, { includeArchived: true }).filter((e) => e.archived));
  const write = useAction();

  return (
    <Screen testID="archived-exercises-screen">
      <Stack.Screen options={{ title: 'Archived Exercises' }} />
      {archived.length === 0 && <ThemedText themeColor="textSecondary">No Archived Exercises.</ThemedText>}
      {archived.map((exercise) => (
        <View key={exercise.id} style={styles.row}>
          <ThemedText style={styles.name}>{exercise.name}</ThemedText>
          <ActionButton
            label="Restore"
            accessibilityLabel={`Restore ${exercise.name}`}
            onPress={() => write((db) => unarchiveExercise(db, exercise.id))}
          />
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  name: { flex: 1 },
});
