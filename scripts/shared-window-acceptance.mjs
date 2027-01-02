// One-file acceptance test for dsh-control-windows 0.1.9+ shared vs isolated viewport.
// Copies alone to any Windows host with the installed plugin; no repo checkout needed.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import http from 'node:http';
import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const installed = path.join(process.env.USERPROFILE || os.homedir(), '.dsh', 'profiles', 'desktop', 'node_modules', 'dsh-control-windows');
const serverEntry = path.join(installed, 'mcp', 'server.mjs');
assert.ok(existsSync(serverEntry), 'Installed plugin not found: ' + serverEntry);
const executable = ['Microsoft/Edge/Application/msedge.exe', 'Google/Chrome/Application/chrome.exe']
  .flatMap(rel => [process.env.ProgramFiles, process.env['ProgramFiles(x86)']].filter(Boolean).map(base => path.join(base, rel)))
  .find(existsSync);
assert.ok(executable, 'Edge or Chrome is required');

const site = http.createServer((req, res) => {
  const who = req.url.includes('employee') ? 'EMPLOYEE-SESSION' : 'ADMIN-SESSION';
  res.setHeader('content-type', 'text/html; charset=utf-8');
  res.end(`<!doctype html><title>${who}</title><main><h1>${who}</h1><p>DSHCW-ACCEPTANCE</p></main>`);
});
await new Promise(r => site.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${site.address().port}`;
const temp = await mkdtemp(path.join(os.tmpdir(), 'dshcw-acceptance-'));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const getJson = async url => { for (let i=0;i<60;i++){ try { const r = await fetch(url); if(r.ok) return await r.json(); } catch {} await sleep(150); } throw Error('timeout '+url); };
const cdpPort = 19400 + (process.pid % 2000);
const browser = spawn(executable, [`--remote-debugging-port=${cdpPort}`, `--user-data-dir=${path.join(temp,'user')}`, '--headless=new', '--no-first-run', '--no-default-browser-check', '--disable-sync', `${base}/admin`], { stdio:'ignore', windowsHide:true });
let cdpSeq = 1;
async function cdpSend(wsUrl, method, params = {}) {
  const ws = new WebSocket(wsUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  const id = cdpSeq++;
  const reply = new Promise((resolve, reject) => { ws.onmessage = e => { const m = JSON.parse(String(e.data)); if (m.id === id) resolve(m); }; ws.onerror = reject; });
  ws.send(JSON.stringify({ id, method, params }));
  const m = await reply; ws.close();
  if (m.error) throw Error(m.error.message);
  return m.result;
}
let server = null;
let results = [];
try {
  const version = await getJson(`http://127.0.0.1:${cdpPort}/json/version`);
  const wsUrl = version.webSocketDebuggerUrl;
  const adminTarget = (await getJson(`http://127.0.0.1:${cdpPort}/json/list`)).find(t => t.type === 'page' && t.url.includes('/admin'));
  assert.ok(adminTarget, 'admin tab did not open');
  const boundsBefore = await cdpSend(wsUrl, 'Browser.getWindowForTarget', { targetId: adminTarget.id });

  server = spawn(process.execPath, [serverEntry], {
    env: { ...process.env, DSHCW_BROWSER_CDP_URL: wsUrl, DSHCW_BROWSER_PROFILE: path.join(temp,'agent'), DSHCW_BROWSER_EXTENSION_PIPE: '', DSHCW_BROWSER_BIDI_URL: '', DSHCW_BROWSER_VIEWPORT_DEFAULT_ENABLED: '1', DSHCW_BROWSER_VIEWPORT_DEFAULT_WIDTH: '1920', DSHCW_BROWSER_VIEWPORT_DEFAULT_HEIGHT: '1080' },
    stdio: ['pipe','pipe','pipe'], windowsHide: true,
  });
  let buf = ''; const pending = new Map(); let idSeq = 1;
  server.stdout.on('data', chunk => { buf += chunk.toString('utf8'); let i; while ((i = buf.indexOf('\n')) >= 0) { const line = buf.slice(0,i).trim(); buf = buf.slice(i+1); if (!line) continue; let m; try { m = JSON.parse(line); } catch { continue; } const resolve = pending.get(m.id); if (resolve) { pending.delete(m.id); resolve(m); } } });
  const rpc = (method, params = {}) => new Promise((resolve, reject) => { const id = idSeq++; const timer = setTimeout(() => reject(Error('MCP timeout: '+method)), 30000); pending.set(id, m => { clearTimeout(timer); resolve(m); }); server.stdin.write(JSON.stringify({ jsonrpc:'2.0', id, method, params }) + '\n'); });
  const call = async (name, args) => { const r = await rpc('tools/call', { name, arguments: args }); let meta = {}; for (const item of r?.result?.content ?? []) { try { const o = JSON.parse(String(item.text ?? '').trim()); if (o && typeof o === 'object') { meta = o; break; } } catch {} } return { ...meta, isError: Boolean(r?.result?.isError) }; };
  await rpc('initialize', { protocolVersion:'2024-11-05', capabilities:{}, clientInfo:{ name:'dshcw-acceptance', version:'1.0' } });
  server.stdin.write(JSON.stringify({ jsonrpc:'2.0', method:'notifications/initialized' }) + '\n');

  const listed = await call('dsh_control_windows_list_windows', {});
  const userBrowser = (listed.browserLane?.browsers ?? []).find(b => b.name === 'Configured browser');
  assert.ok(userBrowser?.id, 'user browser not connected');
  const opened = new Set();

  // Case 1: plain new-tab in existing user window preserves that window and admin tab
  const shared = await call('dsh_control_windows_set_value', { elementId: `${userBrowser.id}:new-tab`, value: `${base}/employee`, observeAfter: 'outline' });
  assert.equal(shared.ok, true, 'shared new-tab failed');
  assert.ok(shared.opened?.id, 'shared new-tab missing opened.id'); opened.add(shared.opened.id);
  assert.equal(shared.viewport.status, 'shared_window_preserved');
  assert.equal(shared.viewport.applied, false);
  assert.equal(shared.viewport.windowType, 'shared');
  assert.ok(shared.lines > 0, 'shared page outline empty');
  assert.deepEqual(await cdpSend(wsUrl, 'Browser.getWindowForTarget', { targetId: adminTarget.id }), boundsBefore, 'admin window bounds changed');
  assert.ok((await getJson(`http://127.0.0.1:${cdpPort}/json/list`)).some(t => t.id === adminTarget.id && t.url.includes('/admin')), 'admin tab changed');
  results.push('PASS shared_window_preserved: ' + shared.opened.id);

  // Case 2: dsh:new-tab creates an isolated window with the exact default CSS viewport
  const isolated = await call('dsh_control_windows_set_value', { elementId: 'dsh:new-tab', value: `${base}/employee`, observeAfter: 'outline' });
  assert.equal(isolated.ok, true, 'isolated new-tab failed');
  assert.ok(isolated.opened?.id, 'isolated new-tab missing opened.id'); opened.add(isolated.opened.id);
  assert.equal(isolated.viewport.status, 'applied_verified');
  assert.equal(isolated.viewport.applied, true);
  assert.equal(isolated.viewport.windowType, 'isolated');
  assert.deepEqual(isolated.viewport.requested, { width: 1920, height: 1080 });
  assert.equal(isolated.viewport.actual.width, 1920); assert.equal(isolated.viewport.actual.height, 1080);
  assert.equal(isolated.viewport.final.width, 1920); assert.equal(isolated.viewport.final.height, 1080);
  results.push('PASS isolated applied_verified 1920x1080: ' + isolated.opened.id);

  for (const id of opened) await call('dsh_control_windows_close_window', { browserTab: id });
  console.log(results.join('\n'));
  console.log('PASS: both cases passed on ' + installed);
} finally {
  try { server?.kill(); } catch {}
  browser.kill();
  site.close();
  await sleep(300);
  await rm(temp, { recursive: true, force: true }).catch(() => {});
}
