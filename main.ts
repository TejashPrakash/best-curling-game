// Entry bundler for Frostmere Curling Club: stages static game/ and screenshots/ into
// /output (or MAKEFUN_OUTPUT_DIR) and generates dossier.json with buildDossier.
import {
  closeSync,
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  openSync,
  readdirSync,
  readSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const targetDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const DOSSIER_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function fmtCount(val: number): string {
  return val.toLocaleString('en-US');
}

function safeIsDir(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

function listEntries(dirPath: string, label: string, issues: string[]) {
  try {
    return readdirSync(dirPath, { withFileTypes: true });
  } catch {
    issues.push(`dossier: ${label} could not be listed`);
    return [];
  }
}

function inspectGameTree(outDir: string, caps: DossierCaps, issues: string[]): void {
  const gameDir = join(outDir, 'game');
  if (!safeIsDir(gameDir)) {
    issues.push('dossier: game/ is absent or not a directory');
    return;
  }

  const maxEntries = caps.game_max_files ?? Infinity;
  const maxBytes = caps.game_max_bytes ?? Infinity;
  const maxPathBytes = caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES;

  const files: Array<{ rel: string; bytes: number }> = [];
  const dirPaths = new Set<string>();
  const oversizePaths: string[] = [];
  const folderCounts = new Map<string, number>();
  let totalEntries = 0;

  const pending = [''];
  while (pending.length > 0) {
    const rel = pending.pop()!;
    const abs = rel === '' ? gameDir : join(gameDir, rel);
    const label = rel === '' ? 'game/' : `game/${rel}/`;

    for (const entry of listEntries(abs, label, issues)) {
      const childRel = rel === '' ? entry.name : `${rel}/${entry.name}`;
      const pathBytes = Buffer.byteLength(childRel);
      if (pathBytes > maxPathBytes) {
        oversizePaths.push(`dossier cap: game/${childRel} path is ${fmtCount(pathBytes)} bytes (max ${fmtCount(maxPathBytes)})`);
      }

      totalEntries += 1;
      const topBucket = childRel.split('/')[0]!;
      if (rel !== '') folderCounts.set(topBucket, (folderCounts.get(topBucket) ?? 0) + 1);

      const stat = lstatSync(join(gameDir, childRel));
      if (stat.isDirectory()) {
        dirPaths.add(childRel);
        pending.push(childRel);
      } else if (stat.isFile()) {
        files.push({ rel: childRel, bytes: stat.size });
      } else {
        issues.push(`dossier: game/${childRel} is not a regular file or directory`);
      }
    }
  }

  issues.push(...oversizePaths.slice(0, 5));
  if (oversizePaths.length > 5) {
    issues.push(`dossier cap: ... ${fmtCount(oversizePaths.length - 5)} more paths exceed ${fmtCount(maxPathBytes)} bytes`);
  }

  if (totalEntries > maxEntries) {
    const heaviest = [...folderCounts]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([name, cnt]) => `game/${name}/ (${fmtCount(cnt)})`);
    const extra = heaviest.length > 0 ? `; top buckets: ${heaviest.join(', ')}` : '';
    issues.push(`dossier cap: game/ contains ${fmtCount(totalEntries)} entries (max ${fmtCount(maxEntries)})${extra}`);
  }

  const totalBytes = files.reduce((acc, item) => acc + item.bytes, 0);
  if (totalBytes > maxBytes) {
    const biggest = [...files]
      .sort((a, b) => b.bytes - a.bytes)
      .slice(0, 3)
      .map((item) => `game/${item.rel} (${fmtCount(item.bytes)} bytes)`);
    issues.push(`dossier cap: game/ files total ${fmtCount(totalBytes)} bytes (max ${fmtCount(maxBytes)}); largest: ${biggest.join(', ')}`);
  }

  const indexEntry = files.find((f) => f.rel === 'index.html');
  if (dirPaths.has('index.html')) {
    issues.push('dossier: game/index.html is a directory rather than an HTML file');
  } else if (!indexEntry) {
    issues.push('dossier: game/index.html is missing');
  } else if (indexEntry.bytes > INDEX_HTML_MAX_BYTES) {
    issues.push(`dossier cap: game/index.html is ${fmtCount(indexEntry.bytes)} bytes (max ${fmtCount(INDEX_HTML_MAX_BYTES)})`);
  }
}

function inspectScreenshots(outDir: string, caps: DossierCaps, issues: string[]): void {
  const shotsDir = join(outDir, 'screenshots');
  if (!safeIsDir(shotsDir)) {
    issues.push('dossier: screenshots/ is missing or not a directory');
    return;
  }

  const maxCount = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);

  const names = listEntries(shotsDir, 'screenshots/', issues)
    .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
    .map((entry) => entry.name)
    .sort();

  if (names.length === 0) issues.push('dossier: screenshots/ has no image files');
  if (names.length > maxCount) {
    issues.push(`dossier cap: screenshots/ contains ${fmtCount(names.length)} files (max ${fmtCount(maxCount)}): ${names.join(', ')}`);
  }

  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of names) {
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      issues.push(`dossier: screenshots/${name} has an unsupported filename`);
    }
    const full = join(shotsDir, name);
    const bytes = lstatSync(full).size;
    if (bytes > maxBytes) {
      issues.push(`dossier cap: screenshots/${name} is ${fmtCount(bytes)} bytes (max ${fmtCount(maxBytes)})`);
    }

    const header = Buffer.alloc(8);
    const fd = openSync(full, 'r');
    try {
      readSync(fd, header, 0, 8, 0);
    } finally {
      closeSync(fd);
    }
    const isJpg = header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
    if (!header.equals(pngMagic) && !isJpg) {
      issues.push(`dossier: screenshots/${name} is not a valid PNG or JPEG image`);
    }
  }
}

function formatRefusalReport(outDir: string, caps: DossierCaps, err: Error): string {
  const issues: string[] = [];
  try {
    inspectGameTree(outDir, caps, issues);
    inspectScreenshots(outDir, caps, issues);
  } catch {
    // Fall back to buildDossier's message if the filesystem changed mid-scan.
  }
  if (issues.length === 0) return `main.ts: unable to write dossier.json: ${err.message}`;
  return [
    `main.ts: dossier.json rejected (${issues.length === 1 ? '1 issue' : `${issues.length} issues`}):`,
    ...issues.map((line) => `  ${line}`),
    `(first error from buildDossier: ${err.message})`,
  ].join('\n');
}

mkdirSync(targetDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(targetDir, 'game'), { recursive: true });
const outShots = join(targetDir, 'screenshots');
mkdirSync(outShots, { recursive: true });
const srcShots = join(repoRoot, 'screenshots');
if (existsSync(srcShots)) {
  cpSync(srcShots, outShots, { recursive: true });
}

try {
  const dossierBytes = buildDossier(targetDir, DOSSIER_CAPS);
  writeFileSync(join(targetDir, 'dossier.json'), dossierBytes);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(formatRefusalReport(targetDir, DOSSIER_CAPS, err));
  process.exitCode = 1;
}
