import { useState, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { useRead, useReadOnTap } from '@/components/database-provider';
import { ExercisePicker } from '@/components/exercise-picker';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import type { ExerciseRow } from '@/db/database';
import { findExercise } from '@/db/exercises';
import type { RoutineContent } from '@/db/routines';
import { EMPTY_SET_VALUES, type SetValues } from '@/db/set-values';
import { getSettings } from '@/db/settings';
import type { ExerciseKind } from '@/domain/exercise';
import { displayValue, type WeightUnit } from '@/domain/weight';
import { useTheme } from '@/hooks/use-theme';

type Field = 'load' | 'reps' | 'durationSeconds';

/** The optional values a Target Set offers for each Exercise Kind. */
const FIELDS: Record<ExerciseKind, readonly { field: Field; label: string }[]> = {
  weightReps: [
    { field: 'load', label: 'Weight' },
    { field: 'reps', label: 'Reps' },
  ],
  bodyweightReps: [{ field: 'reps', label: 'Reps' }],
  weightedBodyweight: [
    { field: 'load', label: 'Added Load' },
    { field: 'reps', label: 'Reps' },
  ],
  duration: [{ field: 'durationSeconds', label: 'Seconds' }],
};

type Entry = { key: number; exercise: ExerciseRow; targetSets: SetValues[] };

export type RoutineDraft = {
  name: string;
  exercises: readonly { exercise: ExerciseRow; targetSets: readonly SetValues[] }[];
};

/**
 * Edits a Routine's name, its ordered Exercises and their Target Sets, all held on screen until
 * Save. Every Target Set value is optional. A typed weight is in the Display Unit; one left
 * alone keeps the unit it was entered in.
 */
export function RoutineEditor({
  initial,
  onSave,
  footer,
}: {
  initial: RoutineDraft;
  onSave: (content: RoutineContent) => void;
  footer?: ReactNode;
}) {
  const colors = useTheme();
  const { displayUnit } = useRead(getSettings);
  const readOnTap = useReadOnTap();
  const [name, setName] = useState(initial.name);
  const [nextKey, setNextKey] = useState(initial.exercises.length);
  const [entries, setEntries] = useState<Entry[]>(() =>
    initial.exercises.map((e, key) => ({ key, exercise: e.exercise, targetSets: [...e.targetSets] })),
  );
  const [picking, setPicking] = useState(false);

  const update = (index: number, change: (entry: Entry) => Entry) =>
    setEntries((current) => current.map((entry, i) => (i === index ? change(entry) : entry)));

  const move = (index: number, by: -1 | 1) =>
    setEntries((current) => {
      const next = [...current];
      [next[index], next[index + by]] = [next[index + by], next[index]];
      return next;
    });

  const add = (exerciseId: string) => {
    const exercise = readOnTap((db) => findExercise(db, exerciseId));
    setPicking(false);
    if (!exercise) return;
    setEntries((current) => [...current, { key: nextKey, exercise, targetSets: [EMPTY_SET_VALUES] }]);
    setNextKey((k) => k + 1);
  };

  const save = () =>
    onSave({
      name,
      exercises: entries.map((e) => ({ exerciseId: e.exercise.id, targetSets: e.targetSets })),
    });

  return (
    <Screen testID="routine-editor-screen">
      <View style={styles.group}>
        <ThemedText type="smallBold">Name</ThemedText>
        <TextInput
          accessibilityLabel="Routine name"
          value={name}
          onChangeText={setName}
          placeholder="Routine name"
          placeholderTextColor={colors.textSecondary}
          style={[styles.input, { backgroundColor: colors.backgroundElement, color: colors.text }]}
        />
      </View>

      {entries.map((entry, index) => {
        const exerciseName = entry.exercise.name;
        return (
          <View key={entry.key} style={[styles.card, { backgroundColor: colors.backgroundElement }]}>
            <View style={styles.header}>
              <ThemedText type="smallBold" style={styles.grow}>
                {exerciseName}
              </ThemedText>
              <SmallButton
                label="↑"
                accessibilityLabel={`Move ${exerciseName} up`}
                disabled={index === 0}
                onPress={() => move(index, -1)}
              />
              <SmallButton
                label="↓"
                accessibilityLabel={`Move ${exerciseName} down`}
                disabled={index === entries.length - 1}
                onPress={() => move(index, 1)}
              />
              <SmallButton
                label="✕"
                accessibilityLabel={`Remove ${exerciseName}`}
                onPress={() => setEntries((current) => current.filter((_, i) => i !== index))}
              />
            </View>

            {entry.targetSets.map((target, setIndex) => {
              const setLabel = `Set ${setIndex + 1} of ${exerciseName}`;
              return (
                <View key={setIndex} style={styles.setRow}>
                  <ThemedText type="small" themeColor="textSecondary" style={styles.setNumber}>
                    {setIndex + 1}
                  </ThemedText>
                  {FIELDS[entry.exercise.kind].map(({ field, label }) => (
                    <TargetValueInput
                      key={field}
                      accessibilityLabel={`${label}, ${setLabel}`}
                      placeholder={field === 'load' ? displayUnit : label.toLowerCase()}
                      value={shown(target, field, displayUnit)}
                      decimal={field === 'load'}
                      onChange={(value) =>
                        update(index, (e) => ({
                          ...e,
                          targetSets: e.targetSets.map((t, i) =>
                            i === setIndex ? withValue(t, field, value, displayUnit) : t,
                          ),
                        }))
                      }
                    />
                  ))}
                  <SmallButton
                    label="✕"
                    accessibilityLabel={`Remove ${setLabel}`}
                    onPress={() =>
                      update(index, (e) => ({ ...e, targetSets: e.targetSets.filter((_, i) => i !== setIndex) }))
                    }
                  />
                </View>
              );
            })}

            <ActionButton
              label="Add Set"
              accessibilityLabel={`Add Set to ${exerciseName}`}
              // A new Target Set repeats the last one, so "3 × 5 at 100 kg" is two taps after the first.
              onPress={() =>
                update(index, (e) => ({ ...e, targetSets: [...e.targetSets, e.targetSets.at(-1) ?? EMPTY_SET_VALUES] }))
              }
            />
          </View>
        );
      })}

      <ActionButton label="Add Exercise" onPress={() => setPicking(true)} />
      <ActionButton label="Save" accessibilityLabel="Save Routine" onPress={save} />
      {footer}

      <Modal visible={picking} animationType="slide" onRequestClose={() => setPicking(false)}>
        <SafeAreaView
          testID="routine-exercise-picker"
          style={[styles.picker, { backgroundColor: colors.background }]}>
          <View style={styles.header}>
            <ThemedText type="subtitle" style={styles.grow}>
              Add Exercise
            </ThemedText>
            <SmallButton label="Cancel" onPress={() => setPicking(false)} />
          </View>
          <ExercisePicker onPick={add} />
        </SafeAreaView>
      </Modal>
    </Screen>
  );
}

function shown(target: SetValues, field: Field, displayUnit: WeightUnit): number | null {
  if (field === 'load') return target.load && displayValue(target.load, displayUnit);
  return target[field];
}

function withValue(target: SetValues, field: Field, value: number | null, displayUnit: WeightUnit): SetValues {
  if (field === 'load') return { ...target, load: value === null ? null : { value, unit: displayUnit } };
  return { ...target, [field]: value };
}

/** A number field that may be left empty; keeps what is typed as text so "102." survives. */
function TargetValueInput({
  accessibilityLabel,
  placeholder,
  value,
  decimal,
  onChange,
}: {
  accessibilityLabel: string;
  placeholder: string;
  value: number | null;
  decimal: boolean;
  onChange: (value: number | null) => void;
}) {
  const colors = useTheme();
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <TextInput
      accessibilityLabel={accessibilityLabel}
      keyboardType={decimal ? 'decimal-pad' : 'number-pad'}
      selectTextOnFocus
      value={draft ?? (value === null ? '' : String(value))}
      placeholder={placeholder}
      placeholderTextColor={colors.textSecondary}
      onChangeText={(text) => {
        setDraft(text);
        const parsed = parse(text, decimal);
        if (parsed !== undefined) onChange(parsed);
      }}
      onBlur={() => setDraft(null)}
      style={[styles.value, { backgroundColor: colors.background, color: colors.text }]}
    />
  );
}

/** The typed number; null when cleared; undefined while it isn't a valid number yet. */
function parse(text: string, decimal: boolean): number | null | undefined {
  const trimmed = text.trim().replace(',', '.');
  if (trimmed === '') return null;
  if (!(decimal ? /^\d+(\.\d*)?$/ : /^\d+$/).test(trimmed)) return undefined;
  return Number(trimmed);
}

function SmallButton({
  label,
  accessibilityLabel = label,
  disabled = false,
  onPress,
}: {
  label: string;
  accessibilityLabel?: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  const colors = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={Spacing.two}
      style={({ pressed }) => [
        styles.small,
        { backgroundColor: pressed ? colors.backgroundSelected : 'transparent', opacity: disabled ? 0.3 : 1 },
      ]}
      onPress={onPress}>
      <ThemedText type="smallBold">{label}</ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  group: { gap: Spacing.two },
  input: { borderRadius: Spacing.two, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two, fontSize: 16 },
  card: { borderRadius: Spacing.three, padding: Spacing.three, gap: Spacing.two },
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  grow: { flex: 1 },
  setRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  setNumber: { width: 20 },
  value: {
    flex: 1,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.two,
    fontSize: 16,
    textAlign: 'center',
  },
  small: { paddingHorizontal: Spacing.two, paddingVertical: Spacing.one, borderRadius: Spacing.two },
  picker: { flex: 1, padding: Spacing.three, gap: Spacing.three },
});
