# Strongify

A personal strength-training log for Android, built with React Native and Expo. Plan Workouts as Routines, log them set by set in the gym, and track Personal Records over time. It works fully offline, for one lifter, with no account.

## Features

- A built-in catalog of 74 Exercises and 4 starter Routines (Push, Pull, Legs, Full Body), plus custom Exercises and Routines.
- Four Exercise Kinds: weight × reps, bodyweight × reps, weighted bodyweight (Added Load × reps), and duration.
- kg and lb, switchable at any time. Each Set keeps the unit it was entered in.
- Start a Workout from a Routine or empty, or log a past Workout from History.
- Previous values and Target Sets pre-fill each Set. Warm-up Sets are excluded from Personal Records.
- A Rest Timer (3:00 by default, adjustable per Exercise) starts when a Set is completed.
- Personal Records: heaviest weight, best Estimated 1RM (Epley), most reps at a weight, longest hold, and more.
- Backup export and import (JSON), and Sets export as CSV, from Settings.
- Dark theme by default, with light and system options.

## Getting started

Requires Node 24.

```bash
npm install     # also enables the git hooks in .githooks
npx expo start  # start the dev server
```

## Development

```bash
npm run check                # type check, lint and tests
npm run check:generated      # fail if the generated catalog or migrations are out of date
npm run db:generate          # create a migration after changing src/db/schema.ts
npm run generate:catalog     # regenerate src/domain/catalog.ts from docs/built-in-catalog.md
npm run db:snapshot-fixture  # before adding a migration: snapshot the current schema's test data
```

`docs/privacy-policy.md` and the `.sql` migrations are inlined into the bundle at build time, so edits to them may not show until you clear the caches: `npx expo start --clear` for the app, `npx jest --clearCache` for tests.

A pre-commit hook runs `npm run check`, and CI runs both checks on every push.

## Architecture

![Strongify architecture](docs/architecture.svg)

`scripts/architecture-diagram.ts` draws this diagram. After changing it, run `npm run draw:architecture`; `npm test` fails while the SVG is out of date. Add `-- --preview` to also render a PNG to look at (macOS only).

## Project layout

| Path | Contents |
| --- | --- |
| `src/app/` | Screens (Expo Router) |
| `src/domain/` | Domain rules in plain TypeScript: units, Estimated 1RM, Personal Records, Placeholders |
| `src/db/` | Drizzle schema, migrations and data access functions over SQLite |
| `docs/built-in-catalog.md` | Source of the built-in Exercises and Routines |
| `docs/privacy-policy.md` | Privacy policy, also shown in the app under Settings > About |
| `docs/store-listing.md` | Google Play listing copy and prepared Play Console answers |
| `docs/adr/` | Architecture decisions |
| `GLOSSARY.md` | Domain vocabulary used in code and UI |
| `CODING_STANDARDS.md` | Review guidelines |

Lint rules keep `src/domain` free of React, Expo and database imports, and keep screens going through the `src/db` functions instead of querying tables directly.

## Releasing

The app is ready to build for Google Play but has not been published. Builds run in the cloud with EAS; profiles are in `eas.json`:

| Profile | Output |
| --- | --- |
| `development` | Development build (dev client), internal distribution |
| `preview` | Installable APK, internal distribution |
| `production` | Signed AAB for Google Play |

```bash
npx eas-cli@latest build --platform android --profile production  # signed AAB
npx eas-cli@latest build --platform android --profile preview     # APK to sideload and test
```

EAS creates and stores the upload keystore on the first build.

### Version numbers

- **Version name:** `expo.version` in `app.json` (shown in Settings > About). Bump it by hand for each release.
- **Version code:** managed by EAS (`cli.appVersionSource` is `remote`) and incremented on every `production` build (`autoIncrement`). The `android.versionCode` in `app.json` only seeded the counter on the first build. Check or set it with `npx eas-cli@latest build:version:get --platform android` and `npx eas-cli@latest build:version:set --platform android`.

Before a release that adds a migration, run `npm run db:snapshot-fixture` first (see Development), so the upgrade test covers the data installed apps have.

### Play policy notes

- `app.json` declares only the `SCHEDULE_EXACT_ALARM` permission (for the Rest Timer); libraries add their own at build time, such as `POST_NOTIFICATIONS` from expo-notifications. `USE_EXACT_ALARM` must not come back: Play restricts it to alarm and calendar apps. The Rest Timer works without On-time Alerts (that permission), which Android 14+ denies by default.
- No data is collected or shared (ADR 0003), which is what the Data safety answers in `docs/store-listing.md` rely on.

### Before an actual Play upload

- Replace the placeholder graphics: the app icon, adaptive icon and splash screen in `assets/images/` are still the Expo template ones, and the Play icon, feature graphic and screenshots listed in `docs/store-listing.md` do not exist yet.
- Replace the `<contact email>` placeholder in `docs/privacy-policy.md` (and the contact details in `docs/store-listing.md`).
- Publish the privacy policy at a public URL: Play needs one, and this repository is private.
- Open a Google Play Console developer account and create the app with package `com.jlaurelli.strongify`.
- Upload the first AAB by hand in the Play Console; Google Play's API, and so `npx eas-cli@latest submit`, only works once the app has had a manual upload. Later builds can go through `eas submit` with a service account key.
- Fill in the listing and App content forms from `docs/store-listing.md`.
- Release to a closed testing track first: new personal developer accounts must run a closed test with testers before production access is granted.
