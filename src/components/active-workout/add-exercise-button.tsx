import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { ExercisePicker } from '@/components/exercise-picker';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { addExerciseToWorkout } from '@/db/workouts';
import { useAction } from '@/hooks/use-action';
import { useTheme } from '@/hooks/use-theme';

import { Sheet } from './sheet';

/**
 * "+ Exercise": picks an Exercise (Archived ones hidden) and adds it to the end of the Workout,
 * with one empty Set. Works on any Workout, active or finished.
 */
export function AddExerciseButton({ workoutId, onAdded }: { workoutId: string; onAdded?: (workoutExerciseId: string) => void }) {
  const colors = useTheme();
  const act = useAction();
  const [picking, setPicking] = useState(false);

  const add = (exerciseId: string) => {
    setPicking(false);
    const id = act((db) => addExerciseToWorkout(db, workoutId, exerciseId));
    if (id) onAdded?.(id);
  };

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Add Exercise"
        onPress={() => setPicking(true)}
        style={[styles.chip, { borderColor: colors.accent }]}>
        <ThemedText type="smallBold" style={{ color: colors.accent }}>
          + Exercise
        </ThemedText>
      </Pressable>
      <Sheet visible={picking} title="Add Exercise" onClose={() => setPicking(false)}>
        <ExercisePicker onPick={add} />
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  chip: {
    borderWidth: 1,
    borderRadius: 18,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two - 1,
  },
});
