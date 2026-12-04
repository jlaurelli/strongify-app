This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Domain

- Use the vocabulary in `GLOSSARY.md` for names in code, UI copy and conversation.
- Read `docs/adr/` before changing architecture, storage, or how weights are stored.
- The code is the source of truth for the architecture; `docs/architecture.svg` is drawn for people. When a change adds, removes or renames something the diagram shows, edit `scripts/architecture-diagram.ts` to match the code and run `npm run draw:architecture` in the same change.
- Domain rules live in `src/domain/`; data access in `src/db/`, as functions taking a `Database` (expo-sqlite in the app, in-memory better-sqlite3 in tests) that throw `RuleViolation` when an operation would break a rule.
- To change `src/db/schema.ts`: run `npm run db:snapshot-fixture` (freezes installed apps' data at the current newest migration, which `src/db/__tests__/migrations.test.ts` upgrades), then edit the schema, then run `npm run db:generate` to create the migration. Commit the fixture with the migration.
- `src/domain/catalog.ts` is generated: edit `docs/built-in-catalog.md`, then run `npm run generate:catalog`.

## Commands

```bash
npm run check               # type check, lint and tests: run before declaring a task done
npx expo install <package>  # app dependencies: resolves SDK-compatible versions
npm i -D <package>          # test and build tooling (`expo install` puts these in dependencies)
npx expo start              # start the dev server
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `npx eas-cli@latest <command>`; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md
