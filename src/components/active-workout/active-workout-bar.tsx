import { useIsFocused, useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { useRead } from '@/components/database-provider';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { getActiveWorkout } from '@/db/workouts';
import { formatDuration } from '@/domain/duration';
import { secondsBetween, useNow } from '@/hooks/use-now';
import { useTheme } from '@/hooks/use-theme';

/**
 * The persistent bar shown while a Workout is in progress: its name and running clock. Tapping
 * it expands the Active Workout screen. Tab screens render it at their foot, which native tabs
 * place directly above the tab bar; only the focused screen's bar is drawn.
 */
export function ActiveWorkoutBar() {
  // Native tabs keep every tab mounted; unfocused ones skip the read and the clock tick.
  return useIsFocused() ? <FocusedBar /> : null;
}

function FocusedBar() {
  const workout = useRead(getActiveWorkout);
  return workout && <Bar name={workout.name} startedAt={workout.startedAt} />;
}

function Bar({ name, startedAt }: { name: string; startedAt: Date }) {
  const colors = useTheme();
  const router = useRouter();
  const now = useNow();
  const clock = formatDuration(secondsBetween(startedAt, now));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Active Workout: ${name}, ${clock}`}
      accessibilityHint="Opens the Active Workout"
      onPress={() => router.push('/active-workout')}
      style={[styles.bar, { backgroundColor: colors.backgroundElement, borderTopColor: colors.backgroundSelected }]}>
      <View style={styles.text}>
        <ThemedText type="smallBold" numberOfLines={1}>
          {name}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary" style={styles.clock}>
          {clock}
        </ThemedText>
      </View>
      <ThemedText type="smallBold" style={{ color: colors.accent }}>
        ⌃
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  text: { flex: 1, flexDirection: 'row', gap: Spacing.two, alignItems: 'baseline' },
  clock: { fontVariant: ['tabular-nums'] },
});
