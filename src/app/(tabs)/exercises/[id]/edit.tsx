import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Alert } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { useRead } from '@/components/database-provider';
import { ExerciseForm } from '@/components/exercise-form';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { findExercise, removeExercise, updateExercise } from '@/db/exercises';
import { useAction } from '@/hooks/use-action';

export default function EditExerciseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const exercise = useRead((db) => findExercise(db, id));
  const write = useAction();

  if (!exercise) {
    return (
      <Screen testID="edit-exercise-screen">
        <Stack.Screen options={{ title: 'Exercise' }} />
        <ThemedText themeColor="textSecondary">That Exercise no longer exists.</ThemedText>
      </Screen>
    );
  }

  const remove = () =>
    Alert.alert(
      `Remove ${exercise.name}?`,
      'An Exercise with history is Archived, so it can be restored later. One that was never used is deleted.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => {
            // Back to the list: the Exercise's own page would be gone, or Archived.
            if (write((db) => removeExercise(db, exercise.id))) router.dismissTo('/exercises');
          },
        },
      ],
    );

  return (
    <Screen testID="edit-exercise-screen">
      <Stack.Screen options={{ title: 'Edit Exercise' }} />
      <ExerciseForm
        initial={exercise}
        onSave={(values) => {
          if (write((db) => (updateExercise(db, exercise.id, values), true))) router.back();
        }}
      />
      {exercise.archived ? (
        <ThemedText themeColor="textSecondary">This Exercise is Archived. Restore it from Archived Exercises.</ThemedText>
      ) : (
        <ActionButton label="Remove Exercise" destructive onPress={remove} />
      )}
    </Screen>
  );
}
