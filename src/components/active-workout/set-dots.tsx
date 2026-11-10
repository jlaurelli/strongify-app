import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { setNumbers } from '@/domain/set-number';
import type { ActiveSet } from '@/hooks/use-active-workout';
import { useTheme } from '@/hooks/use-theme';

/** A dot per Set (done, current, Warm-up Set); tapping one shows that Set. Ends with + Set. */
export function SetDots({
  sets,
  currentSetId,
  onSelect,
  onAdd,
}: {
  sets: readonly ActiveSet[];
  currentSetId: string | null;
  onSelect: (setId: string) => void;
  onAdd: () => void;
}) {
  const colors = useTheme();
  const numbers = setNumbers(sets);
  return (
    <View style={styles.row}>
      {sets.map((set, index) => {
        const done = set.completedAt !== null;
        const current = set.id === currentSetId;
        const name = `${set.isWarmUp ? 'Warm-up Set' : 'Set'} ${numbers[index]}${done ? ', done' : ''}`;
        return (
          <Pressable
            key={set.id}
            accessibilityRole="button"
            accessibilityLabel={name}
            accessibilityState={{ selected: current }}
            hitSlop={6}
            onPress={() => onSelect(set.id)}
            style={[
              styles.dot,
              { backgroundColor: done ? colors.success : colors.backgroundSelected },
              set.isWarmUp && { borderColor: colors.warmUp },
              current && { borderColor: colors.text, transform: [{ scale: 1.3 }] },
            ]}
          />
        );
      })}
      <Pressable accessibilityRole="button" accessibilityLabel="Add Set" hitSlop={6} onPress={onAdd}>
        <ThemedText type="smallBold" style={[styles.add, { color: colors.accent }]}>
          + Set
        </ThemedText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.two, marginBottom: Spacing.two },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: 'transparent' },
  add: { marginLeft: Spacing.two },
});
