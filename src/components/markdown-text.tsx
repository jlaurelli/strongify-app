import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';

export function MarkdownText({ markdown }: { markdown: string }) {
  return (
    <View style={styles.document}>
      {markdown
        .split(/\n\s*\n/)
        .map((block) => block.trim().replace(/\s*\n\s*/g, ' '))
        .filter((block) => block !== '')
        .map((block, index) => {
          const heading = /^## (.*)$/.exec(block);
          if (heading === null) return <ThemedText key={index}>{block}</ThemedText>;
          return (
            <ThemedText key={index} type="subtitle" accessibilityRole="header">
              {heading[1]}
            </ThemedText>
          );
        })}
    </View>
  );
}

const styles = StyleSheet.create({
  document: { gap: Spacing.two },
});
