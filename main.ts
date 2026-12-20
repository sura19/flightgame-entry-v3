// Arunika Post v3 — hand-in program for make.fun's best flight game bounty.
// Node 22, standard library only; nothing here reaches the network or another runtime.
//
// The game is the static, offline site in game/ (index.html plus hand-written ES modules,
// keyboard and mouse, no build step): six sorties over a golden-hour archipelago with
// living weather — thermals that lift, a canyon to thread, a storm cell to skirt.
// This program copies game/ and screenshots/ from
// beside itself into the output directory (/output in the grader, MAKEFUN_OUTPUT_DIR for a
// local check) and writes dossier.json there with the vendored make.fun library, so the
// dossier the judge reads is exactly the one the gate rebuilds.
//
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps, mirrored so a local run refuses the same entries the gate would:
// at most 4 screenshots of 256 KiB, at most 993 entries under game/ totalling 48 MiB
// with paths under 1000 bytes, and 160 KiB of source text in the dossier.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTree(name: string): void {
  const from = join(here, name);
  if (!existsSync(from)) throw new Error(`main.ts: ${name}/ is missing beside main.ts`);
  cpSync(from, join(out, name), { recursive: true });
}

mkdirSync(out, { recursive: true });
copyTree('game');
copyTree('screenshots');

// Report the screenshot set being handed in: the bounty wants 3 or 4 real renders of
// the game, the first by name being the cover, each inside the 256 KiB cap.
const shots = readdirSync(join(out, 'screenshots')).filter((n) => !n.startsWith('.')).sort();
let shotBytes = 0;
for (const name of shots) {
  const bytes = statSync(join(out, 'screenshots', name)).size;
  shotBytes += bytes;
  console.log(`main.ts: screenshot ${name} (${bytes} bytes)`);
  if (bytes > caps.screenshots.max_bytes) {
    console.error(`main.ts: screenshot ${name} is over the 256 KiB cap`);
    process.exitCode = 1;
  }
}
console.log(`main.ts: ${shots.length} screenshots, ${shotBytes} bytes in all`);
if (shots.length < 3 || shots.length > caps.screenshots.max) {
  console.error(`main.ts: expected 3 or 4 screenshots, found ${shots.length}`);
  process.exitCode = 1;
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`main.ts: game/ + ${shots.length} screenshots copied, dossier.json written to ${out}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: dossier refused (${err.limit ?? 'rule'}): ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
