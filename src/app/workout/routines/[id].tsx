import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Alert } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { useRead } from '@/components/database-provider';
import { RoutineEditor } from '@/components/routine-editor';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { findRoutine, removeRoutine, saveRoutine } from '@/db/routines';
import { useAction } from '@/hooks/use-action';

export default function EditRoutineScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const routine = useRead((db) => findRoutine(db, id));
  const write = useAction();

  if (!routine || routine.archived) {
    return (
      <Screen testID="routine-editor-screen">
        <Stack.Screen options={{ title: 'Routine' }} />
        <ThemedText themeColor="textSecondary">
          {routine ? 'This Routine is Archived.' : 'That Routine no longer exists.'}
        </ThemedText>
      </Screen>
    );
  }

  const remove = () =>
    Alert.alert(
      `Remove ${routine.name}?`,
      'A Routine that Workouts came from is Archived; one never used is deleted. Past Workouts are not changed.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => {
            if (write((db) => removeRoutine(db, routine.id))) router.back();
          },
        },
      ],
    );

  return (
    <>
      <Stack.Screen options={{ title: 'Edit Routine' }} />
      <RoutineEditor
        key={routine.id}
        initial={routine}
        onSave={(content) => {
          if (write((db) => (saveRoutine(db, routine.id, content), true))) router.back();
        }}
        footer={<ActionButton label="Remove Routine" destructive onPress={remove} />}
      />
    </>
  );
}
