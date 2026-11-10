import type { ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/**
 * A full-screen panel over the current screen, with a title and a close button. Android's back
 * button closes it too. Its content decides whether it scrolls.
 */
export function Sheet({
  visible,
  title,
  closeLabel = 'Cancel',
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  /** The close button's label, such as "Cancel" for a picker or "Done" for a form that saves as you go. */
  closeLabel?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const colors = useTheme();
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView testID="sheet" style={[styles.sheet, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <ThemedText type="smallBold" accessibilityRole="header" numberOfLines={1} style={styles.title}>
            {title}
          </ThemedText>
          <Pressable accessibilityRole="button" hitSlop={8} onPress={onClose}>
            <ThemedText type="smallBold" style={{ color: colors.accent }}>
              {closeLabel}
            </ThemedText>
          </Pressable>
        </View>
        <View style={styles.body}>{children}</View>
      </SafeAreaView>
    </Modal>
  );
}

/** A labelled text box for a Sheet's form, such as a name or notes. */
export function SheetTextField({
  label,
  value,
  onChangeText,
  placeholder,
  multiline = false,
}: {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  multiline?: boolean;
}) {
  const colors = useTheme();
  return (
    <View style={styles.field}>
      <ThemedText type="small" themeColor="textSecondary">
        {label}
      </ThemedText>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textSecondary}
        multiline={multiline}
        style={[styles.input, multiline && styles.multiline, { backgroundColor: colors.backgroundElement, color: colors.text }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  title: { flex: 1 },
  body: { flex: 1, padding: Spacing.three, gap: Spacing.three },
  field: { gap: Spacing.one },
  input: { borderRadius: Spacing.two, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two, fontSize: 16 },
  multiline: { minHeight: 88, textAlignVertical: 'top' },
});
