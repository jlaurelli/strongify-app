import { Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** A full-width tappable label. `destructive` colours it for removing or discarding. */
export function Button({
  label,
  accessibilityLabel = label,
  onPress,
  destructive = false,
}: {
  label: string;
  /** What a screen reader says, when the label alone is ambiguous (e.g. "Restore" in a list). */
  accessibilityLabel?: string;
  onPress: () => void;
  destructive?: boolean;
}) {
  const colors = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: pressed ? colors.backgroundSelected : colors.backgroundElement },
      ]}>
      <ThemedText type="smallBold" themeColor={destructive ? 'danger' : 'text'}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { alignItems: 'center', paddingVertical: Spacing.three, paddingHorizontal: Spacing.three, borderRadius: Spacing.two },
});
