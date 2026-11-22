import { Stack } from 'expo-router';

import { MarkdownText } from '@/components/markdown-text';
import { Screen } from '@/components/screen';
import { useTheme } from '@/hooks/use-theme';

import policy from '../../docs/privacy-policy.md';

const body = policy.replace(/^# .*\n/, '');

export default function PrivacyPolicyScreen() {
  const colors = useTheme();
  return (
    <Screen testID="privacy-policy-screen">
      <Stack.Screen
        options={{
          headerShown: true,
          title: 'Privacy Policy',
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.text,
        }}
      />
      <MarkdownText markdown={body} />
    </Screen>
  );
}
