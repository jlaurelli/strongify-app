// External: regenerates the git-ignored type files the type check relies on, which Expo otherwise
// only writes when the dev server starts: expo-env.d.ts, and .expo/types/router.d.ts for
// typed routes. Without this, a fresh clone fails on asset imports, and a stale copy fails
// on any route added since the dev server last ran.
// `expo customize tsconfig.json` runs the same type generation without Metro; it leaves
// tsconfig.json unchanged while it already matches Expo's defaults.

const { execSync } = require('child_process');

execSync('npx expo customize tsconfig.json', { stdio: 'ignore', env: { ...process.env, CI: '1' } });
