import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { createRoutineFromWorkout } from '@/db/routines';
import { useAction } from '@/hooks/use-action';
import { useTheme } from '@/hooks/use-theme';

/**
 * "Save as new Routine" for any Workout, finished or past: asks for a name, then creates a
 * Routine with the Workout's Exercises and logged Sets as Target Sets.
 */
export function SaveAsRoutine({ workoutId, suggestedName }: { workoutId: string; suggestedName: string }) {
  const act = useAction();
  const colors = useTheme();
  const [name, setName] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  if (saved !== null) return <ThemedText themeColor="textSecondary">Saved as the Routine {saved}.</ThemedText>;
  if (name === null) return <ActionButton label="Save as new Routine" onPress={() => setName(suggestedName)} />;

  const save = () => {
    const trimmed = name.trim();
    if (act((db) => createRoutineFromWorkout(db, workoutId, trimmed)) !== undefined) setSaved(trimmed);
  };
  return (
    <View style={styles.form}>
      <ThemedText type="smallBold">New Routine</ThemedText>
      <TextInput
        accessibilityLabel="Routine name"
        value={name}
        onChangeText={setName}
        placeholder="Routine name"
        placeholderTextColor={colors.textSecondary}
        autoFocus
        style={[styles.input, { backgroundColor: colors.backgroundElement, color: colors.text }]}
      />
      <View style={styles.buttons}>
        <ActionButton label="Cancel" onPress={() => setName(null)} />
        <ActionButton label="Save Routine" disabled={name.trim() === ''} onPress={save} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: Spacing.two },
  input: { paddingHorizontal: Spacing.three, paddingVertical: Spacing.two, borderRadius: Spacing.two, fontSize: 16 },
  buttons: { flexDirection: 'row', gap: Spacing.two, justifyContent: 'flex-end' },
});
