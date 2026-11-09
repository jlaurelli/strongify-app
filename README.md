# Strongify

A personal strength-training log for Android, built with React Native and Expo. Plan sessions as Routines, log Workouts set by set in the gym, and track Personal Records over time. It works fully offline, for one lifter, with no account.

> **Status:** the domain rules, database and data access layer are in place and tested. The screens are not built yet.

## Features

- A built-in catalog of 74 Exercises and 4 starter Routines (Push, Pull, Legs, Full Body), plus custom Exercises and Routines.
- Four Exercise Kinds: weight × reps, bodyweight × reps, weighted bodyweight (Added Load × reps), and duration.
- kg and lb, switchable at any time. Each Set keeps the unit it was entered in.
- Previous values and Target Sets pre-fill each Set.
- A Rest Timer (3:00 by default, adjustable per Exercise) starts when a Set is completed.
- Personal Records: heaviest weight, best Estimated 1RM (Epley), most reps at a weight, longest hold, and more.
- Dark theme by default, with light and system options.

## Getting started

Requires Node 24.

```bash
npm install     # also enables the git hooks in .githooks
npx expo start  # start the dev server
```

## Development

```bash
npm run check             # type check, lint and tests
npm run check:generated   # fail if the generated catalog or migrations are out of date
npm run db:generate       # create a migration after changing src/db/schema.ts
npm run generate:catalog  # regenerate src/domain/catalog.ts from docs/built-in-catalog.md
```

A pre-commit hook runs `npm run check`, and CI runs both checks on every push.

## Project layout

| Path | Contents |
| --- | --- |
| `src/app/` | Screens (Expo Router) |
| `src/domain/` | Domain rules in plain TypeScript: units, Estimated 1RM, Personal Records, Placeholders |
| `src/db/` | Drizzle schema, migrations and data access functions over SQLite |
| `docs/built-in-catalog.md` | Source of the built-in Exercises and Routines |
| `docs/adr/` | Architecture decisions |
| `GLOSSARY.md` | Domain vocabulary used in code and UI |
| `CODING_STANDARDS.md` | Review guidelines |

Lint rules keep `src/domain` free of React, Expo and database imports, and keep screens going through the `src/db` functions instead of querying tables directly.
