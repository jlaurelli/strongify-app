#!/bin/sh
# Fails if the built-in catalog or the database migrations are out of date with
# their sources (docs/built-in-catalog.md and src/db/schema.ts). Needs a clean tree.
set -e

npm run --silent generate:catalog > /dev/null
npx drizzle-kit generate > /dev/null

if [ -n "$(git status --porcelain)" ]; then
  echo "Generated files are out of date. Run npm run generate:catalog and npm run db:generate, then commit:" >&2
  git status --short >&2
  exit 1
fi
