import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { formatDuration } from '@/domain/duration';
import { useTheme } from '@/hooks/use-theme';

const STEP_SECONDS = 15;

/** A rest time with −15 s / +15 s buttons; never goes below 15 s. */
export function RestTimeStepper({ seconds, onChange }: { seconds: number; onChange: (seconds: number) => void }) {
  const colors = useTheme();
  const button = [styles.button, { backgroundColor: colors.backgroundElement }];
  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Remove 15 seconds"
        style={button}
        onPress={() => onChange(Math.max(STEP_SECONDS, seconds - STEP_SECONDS))}>
        <ThemedText type="smallBold">−15 s</ThemedText>
      </Pressable>
      <ThemedText type="subtitle" style={styles.value}>
        {formatDuration(seconds)}
      </ThemedText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Add 15 seconds"
        style={button}
        onPress={() => onChange(seconds + STEP_SECONDS)}>
        <ThemedText type="smallBold">+15 s</ThemedText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  button: { paddingHorizontal: Spacing.three, paddingVertical: Spacing.two, borderRadius: Spacing.two },
  value: { minWidth: 64, textAlign: 'center', fontVariant: ['tabular-nums'] },
});
