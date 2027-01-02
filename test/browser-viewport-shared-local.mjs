// Local regression: a plain new-tab in an existing user window preserves that
// window's size and other tabs, and returns a valid tab for read-only navigation.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import http from 'node:http';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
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
  const who = req.url.includes('employee') ? 'employee' : 'admin';
  res.setHeader('content-type', 'text/html; charset=utf-8');
  res.end(`<!doctype html><title>${who.toUpperCase()}-SESSION</title><main id="who">${who}</main>`);
});
await new Promise(resolve => site.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${site.address().port}`;
const profile = await mkdtemp(path.join(os.tmpdir(), 'dshcw-shared-window-'));
makePrivateTemp(profile);
const cdpPort = 19300 + (process.pid % 3000);
const browser = spawn(executable, [
  `--remote-debugging-port=${cdpPort}`, `--user-data-dir=${profile}`,
  '--headless=new', '--no-first-run', '--no-default-browser-check', '--disable-sync',
  `${base}/admin`,
], { stdio: 'ignore', windowsHide: true });
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
async function getJson(url) {
  for (let i = 0; i < 60; i++) {
    try { const res = await fetch(url); if (res.ok) return await res.json(); } catch { }
    await sleep(150);
  }
  throw new Error('browser did not expose ' + url);
}
const version = await getJson(`http://127.0.0.1:${cdpPort}/json/version`);
const wsUrl = version.webSocketDebuggerUrl;
const adminTargets = (await getJson(`http://127.0.0.1:${cdpPort}/json/list`)).filter(t => t.type === 'page');
const adminTab = adminTargets.find(t => t.url.includes('/admin'));
assert.ok(adminTab, 'admin tab is open');
let cdpSeq = 1;
async function cdpSend(method, params = {}) {
  const ws = new WebSocket(wsUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  const id = cdpSeq++;
  const reply = new Promise((resolve, reject) => {
    ws.onmessage = event => {
      const msg = JSON.parse(String(event.data));
      if (msg.id === id) resolve(msg);
    };
    ws.onerror = reject;
  });
  ws.send(JSON.stringify({ id, method, params }));
  const msg = await reply;
  ws.close();
  if (msg.error) throw new Error(msg.error.message);
  return msg.result;
}
const boundsBefore = await cdpSend('Browser.getWindowForTarget', { targetId: adminTab.id });

const env = {
  ...process.env,
  DSHCW_BROWSER_CDP_URL: wsUrl,
  DSHCW_BROWSER_PROFILE: profile,
  DSHCW_BROWSER_EXTENSION_PIPE: '',
  DSHCW_BROWSER_BIDI_URL: '',
  DSHCW_BROWSER_VIEWPORT_DEFAULT_ENABLED: '1',
  DSHCW_BROWSER_VIEWPORT_DEFAULT_WIDTH: '1920',
  DSHCW_BROWSER_VIEWPORT_DEFAULT_HEIGHT: '1080',
};
const server = spawn(process.execPath, [path.join(root, 'mcp', 'server.mjs')], { env, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
let buffer = ''; const pending = new Map(); let nextId = 1; let serverLog = '';
server.stdout.on('data', chunk => {
  buffer += chunk.toString('utf8');
  let idx;
  while ((idx = buffer.indexOf('\n')) >= 0) {
    const line = buffer.slice(0, idx).trim(); buffer = buffer.slice(idx + 1);
    if (!line) continue;
    let msg; try { msg = JSON.parse(line); } catch { continue; }
    const resolve = pending.get(msg.id); if (resolve) { pending.delete(msg.id); resolve(msg); }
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
  let parsed = {};
  for (const item of res?.result?.content ?? []) {
    try { const obj = JSON.parse(String(item.text ?? '').trim()); if (obj && typeof obj === 'object') { parsed = obj; break; } } catch { }
  }
  return { ...parsed, isError: Boolean(res?.result?.isError) };
}
let result;
try {
  await rpc('initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'shared-window-local-regression', version: '1.0' } });
  server.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
  const listed = await call('dsh_control_windows_list_windows', {});
  const configured = (listed.browserLane?.browsers ?? []).find(b => b.name === 'Configured browser');
  assert.ok(configured?.id, 'configured user browser is connected');
  result = await call('dsh_control_windows_set_value', { elementId: `${configured.id}:new-tab`, value: `${base}/employee`, observeAfter: 'outline' });
  const meta = result.meta ?? result;
  assert.equal(meta.ok, true, JSON.stringify(meta).slice(0, 600));
  assert.ok(meta.opened?.id, 'opened.id is present');
  if (process.env.DSHCW_VIEWPORT_EVIDENCE) { const { writeFile } = await import('node:fs/promises'); await writeFile(process.env.DSHCW_VIEWPORT_EVIDENCE, JSON.stringify(result)); }
  assert.equal(meta.viewport.status, 'shared_window_preserved');
  assert.equal(meta.viewport.applied, false);
  assert.equal(meta.viewport.windowType, 'shared');
  assert.equal(meta.viewport.reason.includes('VIEWPORT_WINDOW_NOT_ISOLATED'), false);
  assert.deepEqual(meta.viewport.requested, { width: 1920, height: 1080 });
  assert.ok(meta.viewport.actual?.width > 0 && meta.viewport.actual?.height > 0, 'measured actual viewport');
  assert.ok(meta.viewport.final?.width > 0 && meta.viewport.final?.height > 0, 'measured final viewport');
  assert.equal(meta.viewport.actual.width, meta.viewport.final.width, 'viewport unchanged after navigation');
  assert.equal(meta.lines > 0, true, 'page outline returned for read-only navigation');
  const after = (await getJson(`http://127.0.0.1:${cdpPort}/json/list`)).filter(t => t.type === 'page');
  assert.equal(after.find(t => t.id === adminTab.id)?.url, adminTab.url, 'admin tab url untouched');
  assert.deepEqual(await cdpSend('Browser.getWindowForTarget', { targetId: adminTab.id }), boundsBefore, 'admin native window bounds untouched');
  assert.equal(after.some(t => t.url.includes('/employee')), true, 'employee tab opened');
  if (process.env.DSHCW_VIEWPORT_EVIDENCE) {
    const { writeFile } = await import('node:fs/promises');
    await writeFile(process.env.DSHCW_VIEWPORT_EVIDENCE, JSON.stringify(result));
  }
  await call('dsh_control_windows_close_window', { browserTab: meta.opened.id }).catch(() => {});
  console.log(JSON.stringify({ passed: true, opened: meta.opened.id, viewport: { status: meta.viewport.status, applied: meta.viewport.applied, windowType: meta.viewport.windowType, requested: meta.viewport.requested, actual: { width: meta.viewport.actual.width, height: meta.viewport.actual.height }, final: { width: meta.viewport.final.width, height: meta.viewport.final.height } }, adminPreserved: true }));
} finally {
  server.kill();
  browser.kill();
  site.close();
  await sleep(300);
  await rm(profile, { recursive: true, force: true }).catch(() => {});
}
