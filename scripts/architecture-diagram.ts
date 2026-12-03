const W = 1400;
const H = 830;

type Box = { x0: number; y0: number; x1: number; y1: number };
type Shape = Box & { name: string };
type Text = Shape & { owner: Shape | null };
type Point = { x: number; y: number };
type Line = { d: string; points: Point[]; start: boolean; end: boolean };

const FONTS: Record<string, { size: number; char: number }> = {
  t: { size: 13, char: 7.9 },
  s: { size: 11.5, char: 6.1 },
  lbl: { size: 11.5, char: 6.1 },
  zone: { size: 11.5, char: 8.4 },
};
const TOUCH = 4;

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const overlaps = (a: Box, b: Box) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
const inside = (p: Point, b: Box) => p.x > b.x0 && p.x < b.x1 && p.y > b.y0 && p.y < b.y1;
const distance = (p: Point, b: Box) => Math.hypot(Math.max(b.x0 - p.x, 0, p.x - b.x1), Math.max(b.y0 - p.y, 0, p.y - b.y1));
const shrink = (b: Box, n: number): Box => ({ x0: b.x0 + n, y0: b.y0 + n, x1: b.x1 - n, y1: b.y1 - n });

export class Diagram {
  readonly out: string[] = [];
  readonly comps: Shape[] = [];
  readonly texts: Text[] = [];
  readonly lines: Line[] = [];

  constructor(
    readonly width = W,
    readonly height = H,
  ) {}

  raw = (s: string) => {
    this.out.push(s);
  };

  private text(x: number, y: number, text: string, cls: string, anchor: string, owner: Shape | null) {
    const font = FONTS[cls];
    if (!font) throw new Error(`no font metrics for class ${cls}`);
    const w = text.length * font.char;
    const x0 = anchor === 'end' ? x - w : anchor === 'middle' ? x - w / 2 : x;
    this.texts.push({ name: text, owner, x0, x1: x0 + w, y0: y - 0.75 * font.size, y1: y + 0.22 * font.size });
    this.raw(`<text class="${cls}"${anchor === 'start' ? '' : ` text-anchor="${anchor}"`} x="${x}" y="${y}">${esc(text)}</text>`);
  }

  comp = (x: number, y: number, w: number, h: number, title: string, subs: string[] = [], { kind = 'comp', dashed = false } = {}) => {
    const shape = { name: title, x0: x, y0: y, x1: x + w, y1: y + h };
    this.comps.push(shape);
    this.raw(`<g class="${kind}${dashed ? ' dashed' : ''}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="7"/>`);
    this.text(x + 12, y + 21, title, 't', 'start', shape);
    subs.forEach((s, i) => this.text(x + 12, y + 38 + 16 * i, s, 's', 'start', shape));
    this.raw(`</g>`);
  };

  zone = (x: number, y: number, w: number, h: number, label: string, cls: string, { anchor = 'start' } = {}) => {
    this.raw(`<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}" rx="14"/>`);
    this.text(anchor === 'end' ? x + w - 18 : x + 18, y + 24, label, 'zone', anchor, null);
  };

  path = (d: string, { cls = 'flow', start = false, end = true } = {}) => {
    const points: Point[] = [];
    for (const [, cmd, a, b] of d.matchAll(/([A-Za-z])\s*(-?[\d.]+)(?:\s+(-?[\d.]+))?/g)) {
      const last = points.at(-1);
      if (cmd === 'M' && !last && b !== undefined) points.push({ x: +a, y: +b });
      else if (cmd === 'H' && last) points.push({ x: +a, y: last.y });
      else if (cmd === 'V' && last) points.push({ x: last.x, y: +a });
      else throw new Error(`path "${d}": use one M, then H and V only`);
    }
    this.lines.push({ d, points, start, end });
    const m = cls.includes('flow') ? 'f' : 'u';
    this.raw(`<path class="${cls}" d="${d}"${start ? ` marker-start="url(#ah-${m})"` : ''}${end ? ` marker-end="url(#ah-${m})"` : ''}/>`);
  };

  label = (x: number, y: number, text: string, anchor = 'start') => this.text(x, y, text, 'lbl', anchor, null);

  problems(): string[] {
    const found: string[] = [];
    const segments = this.lines.flatMap((line) =>
      line.points.slice(1).map((p, i) => {
        const q = line.points[i];
        return {
          name: `path "${line.d}"`,
          x0: Math.min(p.x, q.x) - 1,
          y0: Math.min(p.y, q.y) - 1,
          x1: Math.max(p.x, q.x) + 1,
          y1: Math.max(p.y, q.y) + 1,
        };
      }),
    );

    for (const t of this.texts) {
      if (t.owner) {
        if (t.x1 > t.owner.x1 - 12 || t.y1 > t.owner.y1 - 4)
          found.push(`"${t.name}" doesn't fit in ${t.owner.name}: widen or heighten it, or shorten the text`);
        continue;
      }
      if (t.x0 < 0 || t.x1 > this.width) found.push(`"${t.name}" runs off the canvas`);
      for (const other of [...this.comps, ...segments]) if (overlaps(t, other)) found.push(`"${t.name}" overlaps ${other.name}`);
      for (const other of this.texts.slice(this.texts.indexOf(t) + 1))
        if (!other.owner && overlaps(t, other)) found.push(`"${t.name}" overlaps "${other.name}"`);
    }

    this.comps.forEach((a, i) => {
      if (a.x0 < 0 || a.y0 < 0 || a.x1 > this.width || a.y1 > this.height) found.push(`${a.name} runs off the canvas`);
      for (const b of this.comps.slice(i + 1)) if (overlaps(a, b)) found.push(`${a.name} overlaps ${b.name}`);
    });

    for (const seg of segments)
      for (const c of this.comps) if (overlaps(shrink(seg, 1), shrink(c, 0.5))) found.push(`${seg.name} crosses ${c.name}`);

    for (const line of this.lines) {
      const ends = [
        { p: line.points[0], arrow: line.start, which: 'start' },
        { p: line.points[line.points.length - 1], arrow: line.end, which: 'end' },
      ];
      for (const { p, arrow, which } of ends) {
        const under = this.comps.find((b) => inside(p, b));
        if (arrow && under) found.push(`path "${line.d}": arrowhead at its ${which} is hidden under ${under.name}`);
        else if (!under && !this.comps.some((b) => distance(p, b) > 0 && distance(p, b) <= TOUCH))
          found.push(`path "${line.d}": its ${which} (${p.x},${p.y}) doesn't touch a box; end it within ${TOUCH}px of one`);
      }
    }
    return [...new Set(found)];
  }

  svg(aria: string, { viewBox = `0 0 ${this.width} ${this.height}`, height = this.height } = {}): string {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${this.width}" height="${height}" role="img" aria-label="${esc(aria)}">
<title>Strongify architecture</title>
<style>${STYLE}</style>
<rect class="bg" x="0" y="0" width="${this.width}" height="${this.height}"/>
${this.out.join('\n')}
</svg>
`;
  }
}

export const ARIA =
  'Strongify architecture. One Expo and React Native app on an Android phone. The UI layer (root layout, Expo Router screens, components and hooks, and the database provider) reads and writes only through the src/db functions, which apply the plain TypeScript rules in src/domain and store everything in strongify.db, a SQLite file on the phone. use-startup.ts runs migrations and syncs the built-in catalog before the screens open. The UI reaches Android notifications, the share sheet, the document picker and files through src/io. At build time, generate-catalog.js turns docs/built-in-catalog.md into src/domain/catalog.ts.';

const COL = { io: 70, ui: 390, db: 710, domain: 1030 };
const ROW = [140, 226, 312, 398];

export function drawArchitecture(): Diagram {
  const g = new Diagram();
  const { comp, zone, path, label } = g;

  g.raw(`<defs>
  <marker id="ah-f" viewBox="0 0 10 10" refX="8.6" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="ah-f" d="M0 0 L10 5 L0 10 z"/></marker>
  <marker id="ah-u" viewBox="0 0 10 10" refX="8.6" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse"><path class="ah-u" d="M0 0 L10 5 L0 10 z"/></marker>
</defs>`);

  zone(14, 14, 1372, 636, 'Android phone', 'z-phone');
  zone(40, 56, 1320, 454, 'Strongify app · Expo + React Native · TypeScript', 'z-app', { anchor: 'end' });
  zone(54, 100, 280, 390, 'Device I/O · src/io', 'z-layer');
  zone(374, 100, 280, 390, 'UI', 'z-layer');
  zone(694, 100, 280, 390, 'Data access · src/db', 'z-core');
  zone(1014, 100, 326, 390, 'Domain · src/domain', 'z-layer');

  comp(COL.ui, ROW[0], 248, 66, '_layout.tsx', ['root layout and splash screen', 'useStartup() → StartupRoot'], { kind: 'root' });
  comp(COL.ui, ROW[1], 248, 66, 'src/app/', ['screens, Expo Router: 4 tabs', 'and 2 full-screen modals']);
  comp(COL.ui, ROW[2], 248, 66, 'components/ · hooks/', ['active workout, forms, charts', 'useAction: RuleViolation → alert']);
  comp(COL.ui, ROW[3], 248, 66, 'database-provider.tsx', ['useRead · useWrite', 're-reads after every write']);
  path('M514 208 V224');
  path('M514 294 V310');
  path('M514 380 V396');

  comp(COL.io, ROW[0], 248, 66, 'share-text-file.ts', ['expo-sharing: export a file']);
  comp(COL.io, ROW[1], 248, 66, 'pick-text-file.ts', ['expo-document-picker: import']);
  comp(COL.io, ROW[2], 248, 66, 'rest-timer-notification.ts', ['expo-notifications, alarm clock', 'on time with the screen off']);
  comp(COL.io, ROW[3], 248, 66, 'before-import-copy.ts', ['expo-file-system: a copy', 'to undo an import']);
  path('M388 259 H320');
  path('M388 345 H320');

  comp(COL.db, ROW[0], 248, 66, 'use-startup.ts', ['run migrations, sync the', 'built-ins, tidy old edits']);
  comp(COL.db, ROW[1], 248, 66, 'workouts.ts · routines.ts', ['exercises, settings, progress', 'throw RuleViolation']);
  comp(COL.db, ROW[2], 248, 66, 'backup.ts · sets-csv.ts', ['backup-import.ts', 'JSON backup, Sets as CSV']);
  comp(COL.db, ROW[3], 248, 66, 'client.ts · schema.ts', ['expo-sqlite, WAL, foreign keys', 'Drizzle tables + migrations']);
  path('M640 173 H708');
  path('M640 431 H676 V259 H708');

  comp(COL.domain, ROW[0], 294, 66, 'weight.ts · estimated-1rm.ts', ['kg and lb, Epley 1RM']);
  comp(COL.domain, ROW[1], 294, 66, 'personal-records.ts', ['Personal Records, progress']);
  comp(COL.domain, ROW[2], 294, 66, 'workout-state.ts', ['placeholder.ts: pre-filled Sets', 'pure: lint bans React, Expo, db']);
  comp(COL.domain, ROW[3], 294, 66, 'catalog.ts', ['generated: built-in', 'Exercises and Routines'], { dashed: true });
  path('M960 259 H1028');

  comp(COL.io, 548, 248, 66, 'Android', ['notifications, share sheet,', 'files, document picker'], { kind: 'ext' });
  comp(COL.db, 548, 248, 66, 'strongify.db', ['SQLite file on the phone', 'one lifter, no account'], { kind: 'data' });
  path('M194 466 V546', { cls: 'use' });
  path('M834 466 V546', { cls: 'use', start: true });
  label(844, 530, 'SQL');

  zone(14, 676, 1372, 140, 'Build time · development machine', 'z-build');
  comp(COL.db, 720, 248, 66, 'built-in-catalog.md', ['docs/: the built-in Exercises', 'and Routines'], { kind: 'data' });
  comp(COL.domain, 720, 294, 66, 'generate-catalog.js', ['npm run generate:catalog']);
  path('M960 753 H1028', { cls: 'use' });
  path('M1177 718 V466', { cls: 'use dashed' });

  return g;
}

export const architectureSvg = () => drawArchitecture().svg(ARIA);

const STYLE = `
svg { --bg: #ffffff; --sheet: #ffffff; --zone: #eef1f5; --core: #e6edfa; --line: #c3cad6; --fg: #19202c;
  --muted: #5a6476; --accent: #2253c4; --ext: #f7f3ec; --data: #edf5ef;
  --sans: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif;
  --mono: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
@media (prefers-color-scheme: dark) {
  svg { --bg: #0d1117; --sheet: #161b22; --zone: #1c222b; --core: #1b2540; --line: #3b4554; --fg: #e3e7ee;
    --muted: #9aa4b4; --accent: #84a9ff; --ext: #262219; --data: #18261d; }
}
.bg { fill: var(--bg); }
.z-phone { fill: none; stroke: var(--line); stroke-width: 1.4; }
.z-app { fill: var(--zone); stroke: var(--line); stroke-width: 1.2; }
.z-layer { fill: none; stroke: var(--line); stroke-dasharray: 4 4; }
.z-core { fill: var(--core); stroke: var(--accent); stroke-width: 1.3; }
.z-build { fill: var(--zone); stroke: var(--line); stroke-width: 1.4; stroke-dasharray: 7 5; }
.zone { font: 600 11.5px var(--sans); letter-spacing: 0.09em; text-transform: uppercase; fill: var(--muted); }
.comp rect { fill: var(--sheet); stroke: var(--line); }
.root rect { fill: var(--sheet); stroke: var(--accent); stroke-width: 1.4; }
.ext rect { fill: var(--ext); stroke: var(--line); }
.data rect { fill: var(--data); stroke: var(--line); }
.dashed rect { stroke-dasharray: 5 4; }
.t { font: 600 13px var(--mono); fill: var(--fg); }
.s, .lbl { font: 11.5px var(--sans); fill: var(--muted); }
path.flow { stroke: var(--accent); stroke-width: 1.7; fill: none; }
path.use { stroke: var(--muted); stroke-width: 1.2; fill: none; }
path.dashed { stroke-dasharray: 5 4; }
.ah-f { fill: var(--accent); }
.ah-u { fill: var(--muted); }
`;
