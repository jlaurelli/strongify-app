import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { ExercisePicker } from '@/components/exercise-picker';
import { Screen } from '@/components/screen';
import { Spacing } from '@/constants/theme';

export default function ExercisesScreen() {
  return (
    <Screen title="Exercises" testID="exercises-screen" scroll={false}>
      <View style={styles.actions}>
        <View style={styles.action}>
          <ActionButton label="New Exercise" onPress={() => router.push('/exercises/new')} />
        </View>
        <View style={styles.action}>
          <ActionButton label="Archived Exercises" onPress={() => router.push('/exercises/archived')} />
        </View>
      </View>
      <ExercisePicker onPick={(id) => router.push({ pathname: '/exercises/[id]/edit', params: { id } })} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: Spacing.two },
  action: { flex: 1 },
});
