// main.ts — hands in Castaway Cove, a 2D side-view survival game.
// The game is plain static files under game/ (game/index.html plus its ES
// modules, no library, no network request) and 4 screenshots under
// screenshots/. This program copies both trees from beside this file into
// the output directory and writes /output/dossier.json with the vendored
// make.fun library, so the judge can read the game from the dossier.
//
// Node 22, standard library only. Run it as:
//   MAKEFUN_OUTPUT_DIR=out node main.ts
// (MAKEFUN_OUTPUT_DIR is required; there is no fallback directory.)

import { chmodSync, cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';
import { refusalReport } from './refusal-report.ts';

// Paths resolve from this file's own location, never from the working
// directory, so the program works from any cwd.
const here = fileURLToPath(new URL('.', import.meta.url));

const outDir = process.env.MAKEFUN_OUTPUT_DIR;
if (!outDir) {
  throw new Error('main.ts: MAKEFUN_OUTPUT_DIR is not set (no ./output fallback; set it to the output directory)');
}

// Create the output tree (recursive mkdir only; never delete or replace it).
mkdirSync(outDir, { recursive: true });
mkdirSync(join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });

// Copy the game and its screenshots in.
cpSync(join(here, 'game'), join(outDir, 'game'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

// The scorer's own caps: the dossier text cap, at most 4 screenshots of
// at most 256 KiB, at most 993 game files totalling at most 48 MiB, and no
// game path over 1000 bytes. buildDossier refuses anything over them.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const dossierPath = join(outDir, 'dossier.json');
try {
  writeFileSync(dossierPath, buildDossier(outDir, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(refusalReport(outDir, caps, err));
  process.exitCode = 1;
}

// The output file alone gets plain 0644 permissions, guarded so a
// read-only filesystem can never fail the hand-in. The output directory
// itself is never chmodded.
try {
  chmodSync(dossierPath, 0o644);
} catch {
  // The grader reads the file regardless; permissions are best-effort.
}

console.log(`main.ts: wrote ${dossierPath}`);
