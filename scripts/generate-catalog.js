// Generates src/domain/catalog.ts from docs/built-in-catalog.md.
// Usage: npm run generate:catalog

const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const md = fs.readFileSync(path.join(root, 'docs/built-in-catalog.md'), 'utf8');

const KINDS = { WR: 'weightReps', BR: 'bodyweightReps', WB: 'weightedBodyweight', D: 'duration' };

const exercises = [];
const routines = [];
let inRoutines = false;
let routine;

for (const line of md.split('\n')) {
  if (line === '## Routines') inRoutines = true;

  const exercise = !inRoutines && line.match(/^\| ([a-z0-9-]+) \| (.+?) \| (WR|BR|WB|D) \|$/);
  if (exercise) exercises.push({ id: exercise[1], name: exercise[2], kind: KINDS[exercise[3]] });

  const heading = inRoutines && line.match(/^### (.+)$/);
  if (heading) {
    routine = { name: heading[1], exercises: [] };
    routines.push(routine);
  }

  const row = routine && line.match(/^\| (.+?) \| (\d+) × (\d+(?::\d\d)?) \|$/);
  if (row) {
    const match = exercises.find((e) => e.name === row[1]);
    if (!match) throw new Error(`Routine ${routine.name} references unknown exercise: ${row[1]}`);
    const [minutes, seconds] = row[3].split(':').map(Number);
    const target = row[3].includes(':') ? `{ durationSeconds: ${minutes * 60 + seconds} }` : `{ reps: ${minutes} }`;
    routine.exercises.push({ exerciseId: match.id, targetSets: Array(Number(row[2])).fill(target) });
  }
}

const slug = (s) => s.toLowerCase().replace(/\s+/g, '-');

const out = `// Generated from docs/built-in-catalog.md by scripts/generate-catalog.js. Do not edit by hand.

import type { ExerciseKind } from './exercise';

export type BuiltInExercise = { id: string; name: string; kind: ExerciseKind };

export type BuiltInRoutine = {
  id: string;
  name: string;
  exercises: { exerciseId: string; targetSets: { reps?: number; durationSeconds?: number }[] }[];
};

export const BUILT_IN_EXERCISES: readonly BuiltInExercise[] = [
${exercises.map((e) => `  { id: '${e.id}', name: '${e.name}', kind: '${e.kind}' },`).join('\n')}
];

export const BUILT_IN_ROUTINES: readonly BuiltInRoutine[] = [
${routines
  .map(
    (r) => `  {
    id: '${slug(r.name)}',
    name: '${r.name}',
    exercises: [
${r.exercises.map((e) => `      { exerciseId: '${e.exerciseId}', targetSets: [${e.targetSets.join(', ')}] },`).join('\n')}
    ],
  },`,
  )
  .join('\n')}
];
`;

fs.writeFileSync(path.join(root, 'src/domain/catalog.ts'), out);
console.log(`${exercises.length} exercises; routines: ${routines.map((r) => `${r.name} (${r.exercises.length})`).join(', ')}`);
