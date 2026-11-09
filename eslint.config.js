// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    // .claude/worktrees holds agent checkouts of this repo.
    ignores: ['dist/*', '.claude/**'],
  },
  {
    // Domain rules are plain TypeScript, testable without a device or database.
    files: ['src/domain/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['react', 'react-native', 'react-native/*', 'expo', 'expo-*', '@expo/*', 'drizzle-orm', 'drizzle-orm/*', '@/db/*', '**/db/*'],
              message: 'src/domain stays plain TypeScript: no React, Expo, Drizzle or database imports.',
            },
          ],
        },
      ],
    },
  },
  {
    // Screens go through the src/db functions, which enforce the domain rules.
    files: ['src/app/**', 'src/components/**', 'src/hooks/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['drizzle-orm', 'drizzle-orm/*', '@/db/schema', '**/db/schema'],
              message: 'Call the src/db functions (e.g. @/db/workouts) instead of querying tables directly.',
            },
          ],
        },
      ],
    },
  },
]);
