#!/usr/bin/env node
// Rename pass: dsh-control-pc-win / dshcp -> dsh-control-windows / dshcw
// Usage: node scripts/rebrand-dshcw.mjs [--dry-run | --apply]
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const apply = process.argv.includes('--apply');
const root = process.cwd();
const EXCLUDE = new Set([
  'AGENTS.md', 'scripts/rebrand-1.0.mjs', 'scripts/rebrand-1.0-links.mjs',
  'scripts/rebrand-1.0-case.mjs', 'scripts/rebrand-dshcw.mjs',
  'CHANGELOG.md', 'THIRD_PARTY.md', 'scripts/viewport-upstream.patch',
]);
const BINARY = /\.(png|jpe?g|gif|ico|webp|zip|tgz|gz|dll|exe|woff2?|ttf|pdf|mp4)$/i;
const PROTECT = [
  'https://github.com/Yu-tao-Li/dsh-computer-use-win',
  'https://github.com/cgissing/windows-computer-use',
  'https://computeruse.win',
];
const RULES = [
  ['mcp-dsh-control-pc-win', 'mcp-dsh-control-windows'],
  ['com.dsh.control_pc_win', 'com.dsh.control_windows'],
  ['dsh_control_pc_win_', 'dsh_control_windows_'],
  ['dsh-control-pc-win', 'dsh-control-windows'],
  ['DSHCP_', 'DSHCW_'],
  ['DSHCP', 'DSHCW'],
  ['dshcp-', 'dshcw-'],
  ['dshcp', 'dshcw'],
  ['Dshcp', 'Dshcw'],
  ['DSHCP_FAILSAFE', 'DSHCW_FAILSAFE'],
];

function transform(text) {
  const saved = [];
  let out = text;
  PROTECT.forEach((token, i) => {
    const key = '\u0000REBRAND_' + i + '\u0000';
    if (out.includes(token)) { saved.push([key, token]); out = out.split(token).join(key); }
  });
  for (const [from, to] of RULES) out = out.split(from).join(to);
  for (const [key, token] of saved) out = out.split(key).join(token);
  return out;
}

const files = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  .split('\0').filter(Boolean)
  .concat(['mcp/browser-viewport.mjs'])
  .filter(f => !EXCLUDE.has(f) && !BINARY.test(f));

let changed = 0;
for (const rel of files) {
  const abs = path.join(root, rel);
  let before; try { before = readFileSync(abs, 'utf8'); } catch { continue; }
  const after = transform(before);
  if (after === before) continue;
  changed++;
  if (apply) writeFileSync(abs, after, 'utf8');
}
console.log(JSON.stringify({ mode: apply ? 'apply' : 'dry-run', scanned: files.length, changed }));
