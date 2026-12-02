import { cp, mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const root = dirname(fileURLToPath(import.meta.url));
const output = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

async function clearContents(directory: string) {
  await mkdir(directory, { recursive: true });
  for (const entry of await readdir(directory)) {
    await rm(join(directory, entry), { recursive: true, force: true });
  }
}

async function main() {
  await mkdir(output, { recursive: true });
  for (const name of ['game', 'screenshots']) {
    const destination = join(output, name);
    await clearContents(destination);
    await cp(join(root, name), destination, { recursive: true });
  }
  const caps = {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  };
  const dossier = buildDossier(output, caps);
  await writeFile(join(output, 'dossier.json'), dossier);
}

main().catch((error) => {
  if (error instanceof DossierError) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
    return;
  }
  process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`);
  process.exitCode = 1;
});
