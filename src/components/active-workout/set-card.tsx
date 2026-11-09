import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { removeSet, updateSet } from '@/db/workouts';
import type { WeightUnit } from '@/domain/weight';
import { useAction } from '@/hooks/use-action';
import type { ActiveSet, ActiveWorkoutExercise } from '@/hooks/use-active-workout';
import { useTheme } from '@/hooks/use-theme';

import { SetFieldInput } from './set-field-input';
import { describeSet, FIELDS_BY_KIND, shownValue, stepFor, unitLabel, type SetField } from './set-fields';
import { isTouched, markTouched } from './touched-fields';

/** One Set of the current Exercise: its label, Previous, an input per field, and Set-level actions. */
export function SetCard({
  entry,
  set,
  displayUnit,
}: {
  entry: ActiveWorkoutExercise;
  set: ActiveSet;
  displayUnit: WeightUnit;
}) {
  const colors = useTheme();
  const act = useAction();
  const { kind } = entry.exercise;
  const done = set.completedAt !== null;

  const change = (field: SetField, value: number | null) => {
    markTouched(set.id, field);
    const typed: Partial<Record<SetField, number | null>> = { [field]: value };
    act((db) => updateSet(db, set.id, typed));
  };

  return (
    <View style={styles.card}>
      <ThemedText type="smallBold" style={{ color: set.isWarmUp ? colors.warmUp : colors.accent }}>
        {set.isWarmUp ? 'Warm-up Set' : `Set ${set.position + 1}`} of {entry.sets.length}
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        Previous: {set.previous ? describeSet(kind, set.previous, displayUnit) : '—'}
      </ThemedText>
      {done && (
        <ThemedText type="smallBold" style={{ color: colors.success }}>
          ✓ Logged
        </ThemedText>
      )}

      {FIELDS_BY_KIND[kind].map(({ field, label, integer }) => {
        const untouched = !done && !isTouched(set.id, field);
        return (
          <SetFieldInput
            key={`${set.id}:${field}`}
            label={label}
            unit={unitLabel(field, displayUnit)}
            value={shownValue(set.placeholder, field, displayUnit)}
            untouched={untouched}
            step={stepFor(field, displayUnit)}
            integer={integer}
            onChange={(value) => change(field, value)}
          />
        );
      })}

      <View style={styles.actions}>
        <Pressable
          accessibilityRole="switch"
          accessibilityLabel="Warm-up Set"
          accessibilityState={{ checked: set.isWarmUp }}
          style={[styles.action, { backgroundColor: set.isWarmUp ? colors.warmUp : colors.backgroundElement }]}
          onPress={() => act((db) => updateSet(db, set.id, { isWarmUp: !set.isWarmUp }))}>
          <ThemedText type="small" style={set.isWarmUp && { color: colors.background }}>
            Warm-up
          </ThemedText>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Remove Set"
          style={[styles.action, { backgroundColor: colors.backgroundElement }]}
          onPress={() => act((db) => removeSet(db, set.id))}>
          <ThemedText type="small">Remove Set</ThemedText>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { alignSelf: 'stretch', alignItems: 'center', gap: Spacing.one },
  actions: { flexDirection: 'row', gap: Spacing.two, marginTop: Spacing.two },
  action: { paddingHorizontal: Spacing.three, paddingVertical: Spacing.two, borderRadius: Spacing.four },
});
