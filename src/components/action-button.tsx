import { Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/**
 * A button for a single action, such as an export in Settings or saving an Exercise.
 * `destructive` colours it for removing or discarding.
 */
export function ActionButton({
  label,
  accessibilityLabel = label,
  disabled = false,
  destructive = false,
  onPress,
}: {
  label: string;
  /** What a screen reader says, when the label alone is ambiguous (e.g. "Restore" in a list). */
  accessibilityLabel?: string;
  disabled?: boolean;
  destructive?: boolean;
  onPress: () => void;
}) {
  const colors = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: pressed ? colors.backgroundSelected : colors.backgroundElement, opacity: disabled ? 0.5 : 1 },
      ]}
      onPress={onPress}>
      <ThemedText type="smallBold" themeColor={destructive ? 'danger' : 'text'}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { paddingHorizontal: Spacing.three, paddingVertical: Spacing.three, borderRadius: Spacing.two },
});
