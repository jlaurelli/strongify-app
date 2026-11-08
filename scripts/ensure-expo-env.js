// Writes expo-env.d.ts, which Expo otherwise only creates on the first `expo start`.
// Without it, a fresh clone (or CI) fails the type check on CSS and asset imports.

const fs = require('fs');

const file = 'expo-env.d.ts';
if (!fs.existsSync(file)) {
  fs.writeFileSync(
    file,
    '/// <reference types="expo/types" />\n\n// NOTE: This file should not be edited and should be in your git ignore',
  );
}
