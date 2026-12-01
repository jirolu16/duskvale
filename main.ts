// Duskvale's hand-in program (Node 22, standard library only).
//
// The game itself is the static site under game/: it opens in a desktop
// browser and plays offline. This program packages one entry for make.fun:
// it copies game/ and screenshots/ into the output directory and writes
// the dossier the judge reads, using the kit's vendored library so the
// bytes match what the gate rebuilds for itself.
//
// Run it locally the way the grader does, with MAKEFUN_OUTPUT_DIR naming
// the output folder:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

// The gate's caps for a game entry, as the kit states them: the dossier's
// text budget, at most four screenshots of at most 256 KiB, and a game/
// tree of at most 993 entries, 48 MiB and 1000-byte paths.
const GATE_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function stage(repoRoot: string, outDir: string): void {
  mkdirSync(outDir, { recursive: true });
  cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
  cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

function main(): number {
  const repoRoot = dirname(fileURLToPath(import.meta.url));
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
  stage(repoRoot, outDir);
  try {
    const dossier = buildDossier(outDir, GATE_CAPS);
    writeFileSync(join(outDir, 'dossier.json'), dossier);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`Duskvale hand-in refused: ${err.message}`);
      return 1;
    }
    throw err;
  }
  console.log(`Duskvale handed in to ${outDir}`);
  return 0;
}

process.exitCode = main();
