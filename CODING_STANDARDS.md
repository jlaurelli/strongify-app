# Coding standards

Judgement calls for reviewing a change. Mechanical rules (types, lint, layer boundaries, generated files, commit messages) are enforced by `npm run check`, `npm run check:generated` and the git hooks, so they are not repeated here.

## Domain language

Names in code, UI copy and tests use the terms in `GLOSSARY.md`, in the sense defined there. A new concept gets a glossary entry in the same change. A term from a glossary entry's _Avoid_ list is a finding.

## The code is the source of truth

Lint allows only tool directives and comments starting `External:`. An `External:` comment is a finding unless it records a fact from outside this repo that the code works around (a platform, library or store-policy quirk); one that explains our own code belongs in names, types and tests instead.

## Deep links open, taps act

Any website or app can open a `strongify://` link to any route with any parameters. A screen reached by a route only reads and displays on open; every write (discarding a Workout, deleting, archiving, importing) happens in response to a tap inside the app, with confirmation for anything destructive.

## Imports are untrusted

A JSON backup being imported may be the wrong file or one edited by hand. Import validates the whole file against a strict schema before writing anything, writes in a single transaction, and keeps a backup of the current data until the import succeeds. Replacing existing data asks for confirmation first.

## History is append-only in spirit

Logged Sets keep the number and unit the lifter entered (ADR 0002); nothing converts, rounds or normalises stored weights. Changes that rewrite existing history (a migration that transforms data, a kind change on a used Exercise) need an ADR.
