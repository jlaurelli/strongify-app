import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { useRead } from '@/components/database-provider';
import { EXERCISE_KIND_LABELS } from '@/components/exercise-kind-label';
import { RestTimeStepper } from '@/components/rest-time-stepper';
import { SegmentedControl } from '@/components/segmented-control';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { getSettings } from '@/db/settings';
import { formatDuration } from '@/domain/duration';
import type { ExerciseKind } from '@/domain/exercise';
import { useTheme } from '@/hooks/use-theme';

export type ExerciseFormValues = { name: string; kind: ExerciseKind; restSeconds: number | null };

const KINDS = (Object.keys(EXERCISE_KIND_LABELS) as ExerciseKind[]).map((value) => ({
  value,
  label: EXERCISE_KIND_LABELS[value],
}));

const REST = [
  { value: 'default', label: 'Default rest time' },
  { value: 'own', label: 'Own rest time' },
] as const;

/**
 * Name, Exercise Kind and optional own rest time. Nothing is written until Save is tapped;
 * `onSave` does the write and reports any refusal.
 */
export function ExerciseForm({
  initial,
  onSave,
}: {
  initial: ExerciseFormValues;
  onSave: (values: ExerciseFormValues) => void;
}) {
  const colors = useTheme();
  const { defaultRestSeconds } = useRead(getSettings);
  const [name, setName] = useState(initial.name);
  const [kind, setKind] = useState(initial.kind);
  const [ownRest, setOwnRest] = useState(initial.restSeconds !== null);
  const [restSeconds, setRestSeconds] = useState(initial.restSeconds ?? defaultRestSeconds);

  return (
    <View style={styles.form}>
      <View style={styles.section}>
        <ThemedText type="subtitle">Name</ThemedText>
        <TextInput
          accessibilityLabel="Name"
          value={name}
          onChangeText={setName}
          placeholder="Exercise name"
          placeholderTextColor={colors.textSecondary}
          style={[styles.input, { backgroundColor: colors.backgroundElement, color: colors.text }]}
        />
      </View>

      <View style={styles.section}>
        <ThemedText type="subtitle">Exercise Kind</ThemedText>
        <SegmentedControl label="Exercise Kind" options={KINDS} value={kind} onChange={setKind} vertical />
      </View>

      <View style={styles.section}>
        <ThemedText type="subtitle">Rest time</ThemedText>
        <SegmentedControl
          label="Rest time"
          options={REST}
          value={ownRest ? 'own' : 'default'}
          onChange={(value) => setOwnRest(value === 'own')}
        />
        {ownRest ? (
          <RestTimeStepper seconds={restSeconds} onChange={setRestSeconds} />
        ) : (
          <ThemedText themeColor="textSecondary">Uses your default rest time, {formatDuration(defaultRestSeconds)}.</ThemedText>
        )}
      </View>

      <ActionButton label="Save" onPress={() => onSave({ name, kind, restSeconds: ownRest ? restSeconds : null })} />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: Spacing.four },
  section: { gap: Spacing.two },
  input: { borderRadius: Spacing.two, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two, fontSize: 16 },
});
