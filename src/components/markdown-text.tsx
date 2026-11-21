import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';

/**
 * Shows a Markdown document bundled with the app, such as docs/privacy-policy.md. It understands
 * only what those documents use below their title: `##` headings and paragraphs separated by blank
 * lines. The caller leaves out the `#` title, which the screen header shows.
 */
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
