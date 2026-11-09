import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';

export default function WorkoutScreen() {
  return (
    <Screen title="Workout">
      <ThemedText themeColor="textSecondary">Start a Workout or pick a Routine here.</ThemedText>
    </Screen>
  );
}
