import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActiveWorkoutScreen } from '@/components/active-workout/active-workout-screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useActiveWorkout } from '@/hooks/use-active-workout';
import { useCollapseActiveWorkout } from '@/hooks/use-end-workout';
import { useTheme } from '@/hooks/use-theme';

/** The Active Workout, presented over the tabs. Opening it only reads; every write is a tap. */
export default function ActiveWorkoutRoute() {
  const workout = useActiveWorkout();
  if (workout) return <ActiveWorkoutScreen workout={workout} />;
  return <NoActiveWorkout />;
}

function NoActiveWorkout() {
  const colors = useTheme();
  const collapse = useCollapseActiveWorkout();
  return (
    <SafeAreaView style={[styles.empty, { backgroundColor: colors.background }]}>
      <View style={styles.message}>
        <ThemedText themeColor="textSecondary">No Workout is in progress.</ThemedText>
        <Pressable accessibilityRole="button" onPress={collapse}>
          <ThemedText type="smallBold" style={{ color: colors.accent }}>
            Back
          </ThemedText>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  empty: { flex: 1 },
  message: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.three },
});
