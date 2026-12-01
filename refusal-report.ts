// refusal-report.ts — when buildDossier refuses the entry, list every
// refusal it would make, so the maker can fix them all in one pass.
// Reads only directory listings and each screenshot's first 8 bytes.

import { closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';
import {
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
  type DossierError,
} from './vendor/makefun-game.ts';

const n = (v: number): string => v.toLocaleString('en-US');

function listDir(path: string): { name: string; isDir: boolean; isFile: boolean }[] {
  try {
    return readdirSync(path, { withFileTypes: true }).map((e) => ({
      name: e.name,
      isDir: e.isDirectory(),
      isFile: e.isFile(),
    }));
  } catch {
    return [];
  }
}

/** Every problem buildDossier would refuse in `dir`, one line each. */
export function refusalReport(dir: string, caps: DossierCaps, err: DossierError): string {
  const found: string[] = [];
  const gameDir = join(dir, 'game');
  const maxFiles = caps.game_max_files ?? Infinity;
  const maxBytes = caps.game_max_bytes ?? Infinity;
  const maxPath = caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES;

  // Walk game/ the way buildDossier does: every entry counts, files sum.
  let entries = 0;
  let totalBytes = 0;
  let sawIndex = false;
  let indexBytes = 0;
  const stack: string[] = [''];
  let gameIsDir = false;
  try {
    gameIsDir = lstatSync(gameDir).isDirectory();
  } catch {
    gameIsDir = false;
  }
  if (!gameIsDir) {
    found.push('dossier: game/ is missing or not a directory');
  } else {
    while (stack.length > 0) {
      const rel = stack.pop()!;
      const abs = rel === '' ? gameDir : join(gameDir, rel);
      for (const e of listDir(abs)) {
        const path = rel === '' ? e.name : `${rel}/${e.name}`;
        if (Buffer.byteLength(path) > maxPath) {
          found.push(`dossier cap: game/${path} is a path of ${n(Buffer.byteLength(path))} bytes (max ${n(maxPath)})`);
        }
        entries++;
        const st = lstatSync(join(gameDir, path));
        if (st.isDirectory()) stack.push(path);
        else if (st.isFile()) {
          totalBytes += st.size;
          if (path === 'index.html') {
            sawIndex = true;
            indexBytes = st.size;
          }
        } else {
          found.push(`dossier: game/${path} is not a plain file or directory`);
        }
      }
    }
    if (entries > maxFiles) found.push(`dossier cap: game/ has ${n(entries)} entries (max ${n(maxFiles)})`);
    if (totalBytes > maxBytes) found.push(`dossier cap: game/ totals ${n(totalBytes)} bytes (max ${n(maxBytes)})`);
    if (!sawIndex) found.push('dossier: game/index.html is missing');
    else if (indexBytes > INDEX_HTML_MAX_BYTES) {
      found.push(`dossier cap: game/index.html is ${n(indexBytes)} bytes (max ${n(INDEX_HTML_MAX_BYTES)})`);
    }
  }

  // screenshots/: plain files, names not starting with '.', in name order.
  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  let shotsIsDir = false;
  try {
    shotsIsDir = lstatSync(shotsDir).isDirectory();
  } catch {
    shotsIsDir = false;
  }
  if (!shotsIsDir) {
    found.push('dossier: screenshots/ is missing or not a directory');
  } else {
    const shots = listDir(shotsDir)
      .filter((e) => e.isFile && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) found.push('dossier: screenshots/ holds no image');
    if (shots.length > maxShots) found.push(`dossier cap: screenshots/ has ${n(shots.length)} files (max ${n(maxShots)})`);
    const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      const path = join(shotsDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        found.push(`dossier: screenshots/${name}: bad name (letters, digits, . _ -, 1-128 chars, not starting with . or -)`);
      }
      if (lstatSync(path).size > maxShotBytes) {
        found.push(`dossier cap: screenshots/${name} is ${n(lstatSync(path).size)} bytes (max ${n(maxShotBytes)})`);
      }
      const head = Buffer.alloc(8);
      const fd = openSync(path, 'r');
      try {
        readSync(fd, head, 0, 8, 0);
      } finally {
        closeSync(fd);
      }
      const isPng = head.equals(pngMagic);
      const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!isPng && !isJpeg) found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG`);
    }
  }

  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length} ${found.length === 1 ? 'reason' : 'reasons'}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
