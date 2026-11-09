import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { useRead } from '@/components/database-provider';
import { EXERCISE_KIND_LABELS } from '@/components/exercise-kind-label';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { listExercises } from '@/db/exercises';
import { searchExercises } from '@/domain/exercise';
import { useTheme } from '@/hooks/use-theme';

/**
 * A searchable list of the active Exercises (Archived ones are hidden).
 * Tapping one calls `onPick` with its id; the caller decides what that means
 * (open its editor, add it to a Workout or a Routine, swap it in).
 *
 * It scrolls itself, so put it in a `Screen` with `scroll={false}` (or another
 * flex: 1 container), not inside a ScrollView.
 */
export function ExercisePicker({ onPick }: { onPick: (exerciseId: string) => void }) {
  const colors = useTheme();
  const [query, setQuery] = useState('');
  const exercises = searchExercises(useRead(listExercises), query);

  return (
    <View style={styles.picker}>
      <TextInput
        accessibilityLabel="Search Exercises"
        placeholder="Search"
        placeholderTextColor={colors.textSecondary}
        value={query}
        onChangeText={setQuery}
        autoCorrect={false}
        style={[styles.search, { backgroundColor: colors.backgroundElement, color: colors.text }]}
      />
      <FlatList
        data={exercises}
        keyExtractor={(exercise) => exercise.id}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={<ThemedText themeColor="textSecondary">No Exercises match.</ThemedText>}
        renderItem={({ item: exercise }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={exercise.name}
            onPress={() => onPick(exercise.id)}
            style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.backgroundElement }]}>
            <ThemedText>{exercise.name}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {EXERCISE_KIND_LABELS[exercise.kind]}
            </ThemedText>
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  picker: { flex: 1, gap: Spacing.two },
  search: { borderRadius: Spacing.two, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two, fontSize: 16 },
  row: { paddingVertical: Spacing.two, paddingHorizontal: Spacing.one, borderRadius: Spacing.two },
});
