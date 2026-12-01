// Sunpatch Garden — the hand-in program for make.fun's
// best-gardening-game-20261201-2200 bounty.
//
// It copies game/ and screenshots/ from this repository into the output
// directory and writes dossier.json there with buildDossier from
// vendor/makefun-game.ts. Outside the grader, MAKEFUN_OUTPUT_DIR stands in
// for /output; inside the grader it defaults to /output.
//
// Node 22, standard library only: no install, no network, no build step.
// The run is deterministic — the same repository always writes the same
// dossier bytes — so the grader's two runs agree.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// The repository root is the directory this file lives in.
const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)));

// The grader writes to /output; a local run honours MAKEFUN_OUTPUT_DIR.
const OUTPUT_DIR = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

// The caps the bounty's gate hands buildDossier (see the kit's gate.json):
// text at most 160 KiB, at most 4 screenshots of at most 256 KiB each,
// game/ at most 993 entries and 48 MiB.
const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
};

// The dossier the gate accepts is at most 1.5 MiB (see competition.yaml).
const DOSSIER_MAX_BYTES = 1536 * 1024;

// Copy one top-level entry (game/ or screenshots/) from the repository
// into the output directory, replacing any earlier copy.
function copyEntry(name) {
  const from = join(REPO_ROOT, name);
  const to = join(OUTPUT_DIR, name);
  cpSync(from, to, { recursive: true });
}

// Fail loudly, before copying anything, when the entry is not hand-in
// shaped: no playable page, or the wrong number of screenshots. A silent
// partial output would still fail the gate, but with a worse error.
function validateEntry() {
  const indexHtml = join(REPO_ROOT, 'game', 'index.html');
  if (!existsSync(indexHtml) || !statSync(indexHtml).isFile()) {
    throw new Error(`missing game/index.html (looked at ${indexHtml})`);
  }
  const shots = readdirSync(join(REPO_ROOT, 'screenshots'))
    .filter((name) => !name.startsWith('.'))
    .sort();
  if (shots.length < 3 || shots.length > 4) {
    throw new Error(`screenshots/ must hold 3 or 4 images, found ${shots.length}`);
  }
  for (const shot of shots) {
    const file = join(REPO_ROOT, 'screenshots', shot);
    if (!statSync(file).isFile() || statSync(file).size > DOSSIER_CAPS.screenshots.max_bytes) {
      throw new Error(`screenshot ${shot} is not a regular file under the byte cap`);
    }
  }
  return shots;
}

function main() {
  // Never let the output directory sit inside the repository: copying
  // game/ into itself would grow the output on every run and the two
  // grader runs would disagree.
  if (OUTPUT_DIR === REPO_ROOT || OUTPUT_DIR.startsWith(REPO_ROOT + '/')) {
    throw new Error(`refusing to write output inside the repository: ${OUTPUT_DIR}`);
  }
  const shots = validateEntry();
  mkdirSync(OUTPUT_DIR, { recursive: true });
  rmSync(join(OUTPUT_DIR, 'game'), { recursive: true, force: true });
  rmSync(join(OUTPUT_DIR, 'screenshots'), { recursive: true, force: true });
  rmSync(join(OUTPUT_DIR, 'dossier.json'), { force: true });
  copyEntry('game');
  copyEntry('screenshots');
  const dossier = buildDossier(OUTPUT_DIR, DOSSIER_CAPS);
  if (dossier.length > DOSSIER_MAX_BYTES) {
    throw new Error(`dossier is ${dossier.length} bytes, over the 1.5 MiB gate cap`);
  }
  const dossierPath = join(OUTPUT_DIR, 'dossier.json');
  writeFileSync(dossierPath, dossier);
  console.log(`Sunpatch Garden: game/ + ${shots.length} screenshots copied, dossier written (${dossier.length} bytes) -> ${dossierPath}`);
}

main();
