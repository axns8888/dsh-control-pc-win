// Local browser smoke test: loads the unpacked extension in an isolated headless Edge
// and verifies full_trust mode + permanent trusted-site TTL via the real extension UI.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const root = path.resolve(new URL('..', import.meta.url).pathname.replace(/^\//, ''));
const extDir = path.join(root, 'extension');
const extId = 'lmggmipojkcogaflkojmpciaacecdkfh';
const manifest = JSON.parse(readFileSync(path.join(extDir, 'manifest.json'), 'utf8'));
assert.equal(manifest.version, '0.2.3');
const chrome = ['C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'].find(require_exists);
function require_exists(p) { try { readFileSync(p); return true; } catch { return false; } }
assert.ok(chrome, 'Edge executable not found');

const server = http.createServer((req, res) => { res.writeHead(200, {'content-type':'text/html; charset=utf-8'}); res.end('<!doctype html><title>local-test</title><form><input type=password><button type=submit>Delete</button></form>'); });
await new Promise(r => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const profile = mkdtempSync(path.join(os.tmpdir(), 'dshcw-fulltrust-'));
const child = spawn(chrome, [
  '--headless=new', '--no-sandbox', '--no-first-run', '--no-default-browser-check', '--disable-gpu',
  '--remote-debugging-port=0', '--remote-allow-origins=*', '--user-data-dir=' + profile,
  '--load-extension=' + extDir, '--window-size=366,672',
  'http://127.0.0.1:' + port + '/'
], { stdio: ['ignore', 'ignore', 'pipe'] });
let chromeErr = '';
child.stderr.on('data', d => { chromeErr += d.toString(); });

const sleep = ms => new Promise(r => setTimeout(r, ms));
let browserWsUrl = null;
for (let i = 0; i < 80; i++) {
  try {
    const dir = path.join(profile, 'DevToolsActivePort');
    const lines = readFileSync(dir, 'utf8').trim().split('\n');
    browserWsUrl = 'ws://127.0.0.1:' + lines[0] + lines[1];
    break;
  } catch { await sleep(150); }
}
assert.ok(browserWsUrl, 'DevTools port not ready');
const httpPort = Number(new URL(browserWsUrl).port);
async function targets() { return (await (await fetch('http://127.0.0.1:' + httpPort + '/json/list')).json()); }
async function cdpEval(wsUrl, expression) {
  const ws = new WebSocket(wsUrl);
  await Promise.race([new Promise((res, rej) => { ws.addEventListener('open', res, {once:true}); ws.addEventListener('error', rej, {once:true}); }), sleep(6000).then(() => { throw new Error('CDP websocket open timeout'); })]);
  const out = await Promise.race([new Promise((res, rej) => {
    ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id === 1) { m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result); } });
    ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } }));
  }), sleep(6000).then(() => { throw new Error('CDP eval timeout'); })]);
  ws.close();
  return out.result?.value;
}

let ok = false;
try {
  let swTarget = null;
  for (let i = 0; i < 60; i++) {
    const list = await targets();
    swTarget = list.find(t => t.type === 'service_worker' && t.url.includes(extId));
    if (swTarget) break;
    await sleep(200);
  }
  if (!swTarget) { console.log('TARGETS', JSON.stringify(await targets())); console.log('CHROME_ERR', chromeErr.split('\n').filter(l => /extension|manifest|ERROR/i.test(l)).slice(-20).join('\n')); }
  assert.ok(swTarget, 'Extension service worker did not start');
  console.log('PING', await cdpEval(swTarget.webSocketDebuggerUrl, '1 + 1'));
  const swInfo = await cdpEval(swTarget.webSocketDebuggerUrl,
    '(async () => ({ version: chrome.runtime.getManifest().version, modes: globalThis.dshAccessPolicy?.MODES, mode: globalThis.dshAccessPolicy?.getPolicy?.()?.mode, effective: globalThis.dshAccessPolicy?.getEffectiveMode?.() }))()');
  console.log('SW', JSON.stringify(swInfo));
  assert.equal(swInfo.version, '0.2.3');
  assert.ok(swInfo.modes.includes('full_trust'));
  const states = await cdpEval(swTarget.webSocketDebuggerUrl,
    '(async () => { const p = globalThis.dshAccessPolicy; await p.setMode("full_trust", { source: "trusted_ui" }); await new Promise(r => setTimeout(r, 150)); const entry = await p.addTrustedOrigin("http://127.0.0.1:' + port + '", { permanent: true, source: "trusted_ui" }); return { mode: p.getEffectiveMode(), entry, trusted: p.isOriginTrusted("http://127.0.0.1:' + port + '") }; })()');
  console.log('STATES', JSON.stringify(states));
  assert.equal(states.mode, 'full_trust');
  assert.equal(states.entry.permanent, true);
  assert.equal(states.entry.expiresAt, null);
  assert.equal(states.trusted, true);
  const version = await (await fetch('http://127.0.0.1:' + httpPort + '/json/version')).json();
  const ws = new WebSocket(version.webSocketDebuggerUrl);
  await Promise.race([new Promise((res, rej) => { ws.addEventListener('open', res, {once:true}); ws.addEventListener('error', rej, {once:true}); }), sleep(6000).then(() => { throw new Error('browser ws timeout'); })]);
  const created = await Promise.race([new Promise((res, rej) => {
    ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id === 1) { m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result); } });
    ws.send(JSON.stringify({ id: 1, method: 'Target.createTarget', params: { url: 'chrome-extension://' + extId + '/library.html' } }));
  }), sleep(6000).then(() => { throw new Error('createTarget timeout'); })]);
  ws.close();
  let uiTarget = null;
  for (let i = 0; i < 40; i++) {
    uiTarget = (await targets()).find(t => t.type === 'page' && t.url.includes(extId + '/library.html'));
    if (uiTarget) break;
    await sleep(150);
  }
  assert.ok(uiTarget, 'Extension library page did not open');
  const ui = await cdpEval(uiTarget.webSocketDebuggerUrl,
    '(async () => { await new Promise(r => setTimeout(r, 400)); return { modeRadios: [...document.querySelectorAll("input[name=policy-mode]")].map(x => x.value), ttlOptions: [...document.querySelectorAll("#trusted-origin-ttl option")].map(x => x.value), fullTrustTitle: document.getElementById("policy-title-full_trust")?.textContent, permanentLabel: document.getElementById("ttl-opt-permanent")?.textContent, currentBtn: document.getElementById("trusted-origin-current")?.textContent }; })()');
  console.log('UI', JSON.stringify(ui));
  assert.ok(ui.modeRadios.includes('full_trust'));
  assert.ok(ui.ttlOptions.includes('permanent'));
  assert.match(ui.fullTrustTitle || '', /完全信任/);
  assert.match(ui.permanentLabel || '', /永久授信/);
  // Side-panel narrow width (~366px): heading and status must both be fully visible.
  const ws2 = new WebSocket(uiTarget.webSocketDebuggerUrl);
  await Promise.race([new Promise((res, rej) => { ws2.addEventListener('open', res, {once:true}); ws2.addEventListener('error', rej, {once:true}); }), sleep(6000).then(() => { throw new Error('ui ws timeout'); })]);
  await Promise.race([new Promise((res, rej) => {
    ws2.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id === 1) { m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result); } });
    ws2.send(JSON.stringify({ id: 1, method: 'Emulation.setDeviceMetricsOverride', params: { width: 366, height: 672, screenWidth: 366, screenHeight: 672, deviceScaleFactor: 1, mobile: true, fitWindow: false } }));
  }), sleep(6000).then(() => { throw new Error('emulation timeout'); })]);
  ws2.close();
  const narrow = await cdpEval(uiTarget.webSocketDebuggerUrl,
    '(async () => { document.getElementById("live-status-text").textContent = "已连接 · DeepSeek Harness"; await new Promise(r => setTimeout(r, 200)); const h = document.getElementById("heading"), s = document.getElementById("live-status-text"), hdr = document.querySelector(".app-header"); const hr = h.getBoundingClientRect(), sr = s.getBoundingClientRect(); return { innerWidth: window.innerWidth, brandBasis: getComputedStyle(document.querySelector(".brand")).flexBasis, heading: h.textContent, headingClipped: h.scrollWidth > h.clientWidth + 1, headingWidth: hr.width, status: s.textContent, statusVisible: sr.width > 0 && sr.height > 0, headerHeight: hdr.getBoundingClientRect().height }; })()');
  console.log('NARROW', JSON.stringify(narrow));
  assert.equal(narrow.headingClipped, false, 'Side-panel heading must not be ellipsized');
  assert.equal(narrow.statusVisible, true);
  ok = true;
} finally {
  child.kill('SIGKILL');
  server.close();
  await Promise.race([new Promise(r => child.once('exit', r)), sleep(2000)]);
  try { rmSync(profile, { recursive: true, force: true }); } catch {}
}
console.log(JSON.stringify({ passed: ok }));
