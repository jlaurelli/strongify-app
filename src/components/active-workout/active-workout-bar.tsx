import { useIsFocused, useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { useRead } from '@/components/database-provider';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { getActiveWorkout } from '@/db/workouts';
import { formatDuration, secondsBetween } from '@/domain/duration';
import { useNow } from '@/hooks/use-now';
import { useTheme } from '@/hooks/use-theme';

import { restSecondsLeft } from './rest-timer';

/**
 * The persistent bar shown while a Workout is in progress: its name, running clock and any
 * Rest Timer countdown. Tapping
 * it expands the Active Workout screen. Tab screens render it at their foot, which native tabs
 * place directly above the tab bar; only the focused screen's bar is drawn.
 */
export function ActiveWorkoutBar() {
  // Native tabs keep every tab mounted; unfocused ones skip the read and the clock tick.
  return useIsFocused() ? <FocusedBar /> : null;
}

function FocusedBar() {
  const workout = useRead(getActiveWorkout);
  return workout && <Bar name={workout.name} startedAt={workout.startedAt} restEndsAt={workout.restEndsAt} />;
}

function Bar({ name, startedAt, restEndsAt }: { name: string; startedAt: Date; restEndsAt: Date | null }) {
  const colors = useTheme();
  const router = useRouter();
  const now = useNow();
  const clock = formatDuration(secondsBetween(startedAt, now));
  const restLeft = restSecondsLeft(restEndsAt, now);
  const rest = restLeft > 0 ? `Rest ${formatDuration(restLeft)}` : null;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Active Workout: ${name}, ${clock}${rest ? `, ${rest}` : ''}`}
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
      {rest && (
        <ThemedText type="smallBold" style={[styles.clock, { color: colors.accent }]}>
          {rest}
        </ThemedText>
      )}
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
