import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { createReadStream } from 'node:fs';
import { access, mkdir, mkdtemp, readFile, readdir, stat, rm } from 'node:fs/promises';
import { tmpdir, homedir } from 'node:os';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const root = fileURLToPath(new URL('.', import.meta.url));
const gameRoot = resolve(root, 'game');
const shots = JSON.parse(await readFile(join(root, 'shots.json'), 'utf8'));
const contentTypes = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };

async function locateChrome() {
  if (process.env.CHROME_BIN) return process.env.CHROME_BIN;
  const base = join(homedir(), '.cache', 'puppeteer', 'chrome');
  try {
    const versions = (await readdir(base)).sort().reverse();
    for (const version of versions) {
      const candidate = join(base, version, 'chrome-linux64', 'chrome');
      try { await access(candidate); if ((await stat(candidate)).isFile()) return candidate; } catch {}
    }
  } catch {}
  throw new Error('Chrome not found; set CHROME_BIN or install Puppeteer Chrome.');
}
function run(binary, args) { execFileSync(binary, args, { stdio: 'ignore', timeout: 120000 }); }

function captureChrome(binary, args, screenshotPath) {
  return new Promise((resolveCapture, rejectCapture) => {
    const child = spawn(binary, args, { stdio: 'ignore', detached: true });
    let stableChecks = 0;
    let previousSize = 0;
    let completed = false;
    const started = Date.now();
    const finish = (error = null) => {
      if (completed) return;
      completed = true;
      clearInterval(poll);
      clearTimeout(deadline);
      if (child.exitCode === null && child.signalCode === null) {
        try { process.kill(-child.pid, 'SIGTERM'); } catch { child.kill('SIGTERM'); }
      }
      error ? rejectCapture(error) : resolveCapture();
    };
    const poll = setInterval(async () => {
      try {
        const size = (await stat(screenshotPath)).size;
        if (size > 0 && size === previousSize) stableChecks++;
        else stableChecks = 0;
        previousSize = size;
        if (stableChecks >= 3) finish();
      } catch {}
      if (Date.now() - started > 45000) finish(new Error(`Chrome did not write ${screenshotPath} within 45 seconds.`));
    }, 150);
    const deadline = setTimeout(() => finish(new Error(`Chrome timed out while rendering ${screenshotPath}.`)), 50000);
    child.once('error', finish);
    child.once('exit', (code, signal) => {
      if (code === 0) finish();
      else finish(new Error(`Chrome exited with ${code ?? signal} before writing ${screenshotPath}.`));
    });
  });
}

const server = createServer((request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname);
    const file = resolve(gameRoot, `.${pathname === '/' ? '/index.html' : pathname}`);
    if (!file.startsWith(gameRoot + '/') && file !== gameRoot) { response.writeHead(403).end(); return; }
    response.writeHead(200, { 'content-type': contentTypes[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
    createReadStream(file).on('error', () => { if (!response.headersSent) response.writeHead(404); response.end(); }).pipe(response);
  } catch { response.writeHead(400).end(); }
});

await new Promise((resolveListen, reject) => {
  server.once('error', reject);
  server.listen(0, '127.0.0.1', resolveListen);
});
const address = server.address();
const port = typeof address === 'object' && address ? address.port : 0;
const chrome = await locateChrome();
const temp = await mkdtemp(join(tmpdir(), 'monsoon-harbour-'));
const screenshots = join(root, 'screenshots');
await mkdir(screenshots, { recursive: true });

try {
  for (const shot of shots) {
    const png = join(temp, `${shot.name}.png`);
    const jpg = join(screenshots, shot.name);
    const url = `http://127.0.0.1:${port}/index.html${shot.query}`;
    await captureChrome(chrome, ['--headless', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--window-size=1280,720', '--virtual-time-budget=20000', `--screenshot=${png}`, url], png);
    let bytes = Infinity;
    for (let quality = 4; quality <= 12; quality++) {
      run('ffmpeg', ['-y', '-i', png, '-q:v', String(quality), jpg]);
      bytes = (await stat(jpg)).size;
      if (bytes <= 250000) break;
    }
    if (bytes > 250000) throw new Error(`${shot.name} exceeds 250000 bytes (${bytes}).`);
    const dimensions = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=s=x:p=0', jpg], { encoding: 'utf8' }).trim();
    if (dimensions !== '1280x720') throw new Error(`${shot.name} has dimensions ${dimensions}, expected 1280x720.`);
    process.stdout.write(`${shot.name}: ${bytes} bytes\n`);
  }
} finally {
  server.close();
  await rm(temp, { recursive: true, force: true });
}
