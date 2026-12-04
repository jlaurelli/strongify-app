import { spawnSync } from 'child_process';
import { mkdtempSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

import { ARIA, drawArchitecture, type Diagram } from './architecture-diagram';

const SVG_PATH = join(process.cwd(), 'docs', 'architecture.svg');

function preview(g: Diagram): string {
  const dir = mkdtempSync(join(tmpdir(), 'strongify-architecture-'));
  const pad = (g.width - g.height) / 2;
  const file = join(dir, 'architecture.svg');
  writeFileSync(file, g.svg(ARIA, { viewBox: `0 ${-pad} ${g.width} ${g.width}`, height: g.width }));
  const run = (cmd: string, ...args: string[]) => {
    const r = spawnSync(cmd, args, { encoding: 'utf8' });
    if (r.status !== 0) throw new Error(`${cmd} failed (macOS only): ${r.stderr || r.error}`);
  };
  run('qlmanage', '-t', '-s', String(g.width), '-o', dir, file);
  const png = `${file}.png`;
  run('sips', '--cropToHeightWidth', String(g.height), String(g.width), png);
  return png;
}

const g = drawArchitecture();
writeFileSync(SVG_PATH, g.svg(ARIA));
console.log(`wrote ${SVG_PATH}`);
if (process.argv.includes('--preview')) console.log(`preview: ${preview(g)}`);
const problems = g.problems();
if (problems.length) {
  console.error(`\nLayout problems:\n${problems.map((p) => `  ${p}`).join('\n')}`);
  process.exitCode = 1;
}
