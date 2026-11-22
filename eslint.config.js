const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

const TOOL_DIRECTIVE = /^(eslint[\s-]|global\s|@jest-environment\s|@type\s|@ts-)/;
const OUTSIDE_FACT = /^External: /;

const onlyNecessaryComments = {
  meta: {
    type: 'suggestion',
    messages: {
      comment:
        "The code is the source of truth: delete this comment, or start it with 'External: ' if it records a fact from outside this repo that the code works around.",
    },
  },
  create(context) {
    return {
      Program() {
        let outsideFactEndsOnLine = -1;
        for (const comment of context.sourceCode.getAllComments()) {
          const text = comment.value.replace(/^\*?\s*/, '');
          const continuesOutsideFact = comment.type === 'Line' && comment.loc.start.line === outsideFactEndsOnLine + 1;
          if (OUTSIDE_FACT.test(text) || continuesOutsideFact) {
            outsideFactEndsOnLine = comment.loc.end.line;
          } else if (!TOOL_DIRECTIVE.test(text)) {
            context.report({ loc: comment.loc, messageId: 'comment' });
          }
        }
      },
    };
  },
};

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', '.claude/**'],
  },
  {
    files: ['**/*.{js,ts,tsx}'],
    ignores: ['src/domain/catalog.ts', 'src/db/migrations/**'],
    plugins: { strongify: { rules: { 'only-necessary-comments': onlyNecessaryComments } } },
    rules: { 'strongify/only-necessary-comments': 'error' },
  },
  {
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
