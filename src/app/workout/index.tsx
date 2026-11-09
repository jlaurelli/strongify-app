import { router } from 'expo-router';

import { ActionButton } from '@/components/action-button';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';

export default function WorkoutScreen() {
  return (
    <Screen title="Workout">
      <ThemedText themeColor="textSecondary">Start a Workout or pick a Routine here.</ThemedText>
      <ActionButton label="Manage Routines" onPress={() => router.push('/workout/routines')} />
    </Screen>
  );
}
