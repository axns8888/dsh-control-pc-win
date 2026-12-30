// Renders the unified DSH product-line icon from icon.svg / icon.html.
// Usage: node assets/market/render-icon.mjs
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '..', '..');
const browser = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].find(candidate => candidate && existsSync(candidate));
if (!browser) throw new Error('Set CHROME_PATH to a Chrome or Edge executable');

const profile = mkdtempSync(path.join(os.tmpdir(), 'dshcw-icon-'));
const common = ['--headless=new', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
  `--user-data-dir=${profile}`, '--virtual-time-budget=3000', '--default-background-color=00000000'];

function shot(page, size, output, scale = 1) {
  const url = pathToFileURL(path.join(here, page)).href;
  const res = spawnSync(browser, [...common, `--force-device-scale-factor=${scale}`,
    `--window-size=${size},${size}`, `--screenshot=${output}`, url], { encoding: 'utf8' });
  if (res.status !== 0) throw new Error(res.stderr || `${browser} exited with ${res.status}`);
  console.log(`${path.relative(repo, output)}  ${size * scale}x${size * scale}`);
}

try {
  shot('icon.html', 90, path.join(here, 'icon-180.png'), 2);
  for (const size of [16, 32, 48]) shot('icon-small.html', size, path.join(repo, 'extension', 'icons', `icon-${size}.png`));
  shot('icon.html', 128, path.join(repo, 'extension', 'icons', 'icon-128.png'));
} finally {
  rmSync(profile, { recursive: true, force: true });
}
