// Local regression: isolated dsh:new-tab applies the device default CSS viewport
// and passes the strict viewport verification contract on a real Chromium window.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import http from 'node:http';
import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { makePrivateTemp } from './private-temp.mjs';

const root = process.env.DSHCW_PACKAGE_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const executable = ['Microsoft/Edge/Application/msedge.exe', 'Google/Chrome/Application/chrome.exe']
  .flatMap(rel => [process.env.ProgramFiles, process.env['ProgramFiles(x86)']].filter(Boolean).map(base => path.join(base, rel)))
  .find(existsSync);
if (!executable) { console.log(JSON.stringify({ skipped: true, reason: 'no Edge/Chrome found' })); process.exit(0); }

const site = http.createServer((req, res) => {
  res.setHeader('content-type', 'text/html; charset=utf-8');
  res.end('<!doctype html><title>VIEWPORT-REGRESSION</title><main id="who">employee</main>');
});
await new Promise(resolve => site.listen(0, '127.0.0.1', resolve));
const url = `http://127.0.0.1:${site.address().port}/employee`;
const profile = await mkdtemp(path.join(os.tmpdir(), 'dshcw-viewport-local-'));
makePrivateTemp(profile);
const env = {
  ...process.env,
  DSHCW_BROWSER_APP: /msedge/i.test(executable) ? 'edge' : 'chrome',
  DSHCW_BROWSER_PROFILE: profile,
  DSHCW_BROWSER_HEADLESS: '1',
  DSHCW_BROWSER_ATTACH_USER: '0',
  DSHCW_BROWSER_EXTENSION_PIPE: '',
  DSHCW_BROWSER_CDP_URL: '',
  DSHCW_BROWSER_BIDI_URL: '',
  DSHCW_BROWSER_VIEWPORT_DEFAULT_ENABLED: '1',
  DSHCW_BROWSER_VIEWPORT_DEFAULT_WIDTH: '1920',
  DSHCW_BROWSER_VIEWPORT_DEFAULT_HEIGHT: '1080',
};
const server = spawn(process.execPath, [path.join(root, 'mcp', 'server.mjs')], { env, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
let buffer = '';
const pending = new Map();
let nextId = 1;
let serverLog = '';
server.stdout.on('data', chunk => {
  buffer += chunk.toString('utf8');
  let idx;
  while ((idx = buffer.indexOf('\n')) >= 0) {
    const line = buffer.slice(0, idx).trim();
    buffer = buffer.slice(idx + 1);
    if (!line) continue;
    let msg; try { msg = JSON.parse(line); } catch { continue; }
    const resolve = pending.get(msg.id);
    if (resolve) { pending.delete(msg.id); resolve(msg); }
  }
});
server.stderr.on('data', chunk => { serverLog += chunk.toString('utf8'); });
function rpc(method, params = {}) {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${method} timed out; ${serverLog.slice(-500)}`)), 30000);
    pending.set(id, msg => { clearTimeout(timer); resolve(msg); });
    server.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
  });
}
async function call(name, args) {
  const res = await rpc('tools/call', { name, arguments: args });
  const content = res?.result?.content ?? [];
  let parsed = {};
  for (const item of content) {
    try {
      const candidate = JSON.parse(String(item.text ?? '').trim());
      if (candidate && typeof candidate === 'object') { parsed = candidate; break; }
    } catch { }
  }
  return { ...parsed, isError: Boolean(res?.result?.isError) };
}
let result;
try {
  await rpc('initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'viewport-local-regression', version: '1.0' } });
  server.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
  result = await call('dsh_control_windows_set_value', { elementId: 'dsh:new-tab', value: url, observeAfter: 'outline' });
  const meta = result.meta ?? result;
  assert.equal(meta.ok, true, JSON.stringify(meta).slice(0, 500));
  assert.ok(meta.opened?.id, 'opened.id is present');
  const vp = meta.viewport;
  assert.equal(vp.status, 'applied_verified');
  assert.equal(vp.applied, true);
  assert.equal(vp.windowType, 'isolated');
  assert.deepEqual(vp.requested, { width: 1920, height: 1080 });
  assert.equal(vp.actual.width, 1920); assert.equal(vp.actual.height, 1080);
  assert.equal(vp.final.width, 1920); assert.equal(vp.final.height, 1080);
  // Strict caller contract (same checks as viewport.cjs verify).
  assert.equal(vp.created && vp.created.width !== undefined, true);
  if (process.env.DSHCW_VIEWPORT_EVIDENCE) {
    const { writeFile } = await import('node:fs/promises');
    await writeFile(process.env.DSHCW_VIEWPORT_EVIDENCE, JSON.stringify(result));
  }
  await call('dsh_control_windows_close_window', { browserTab: meta.opened.id }).catch(() => {});
  console.log(JSON.stringify({ passed: true, opened: meta.opened.id, viewport: { status: vp.status, applied: vp.applied, windowType: vp.windowType, requested: vp.requested, actual: { width: vp.actual.width, height: vp.actual.height }, final: { width: vp.final.width, height: vp.final.height } } }));
} finally {
  server.kill();
  site.close();
  await rm(profile, { recursive: true, force: true }).catch(() => {});
}
