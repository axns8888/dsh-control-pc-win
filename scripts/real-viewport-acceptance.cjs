#!/usr/bin/env node
'use strict';
// Real-platform acceptance harness for target CSS viewport capability.
// Drives the exact installed MCP server through stdio (same transport/settings
// as DSH) because the current session's wincu tool binding can be auto-disabled
// by DSH plugin management while this fix is being deployed.
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const os = require('node:os');
const { spawn, spawnSync } = require('node:child_process');
const PLUGIN = process.env.DSH_VIEWPORT_PLUGIN || path.join(os.homedir(), '.dsh', 'profiles', 'desktop', 'node_modules', 'dsh-computer-use-win');
const ELECTRON = process.env.DSH_VIEWPORT_ELECTRON || 'F:\\Tools\\DeepSeek Harness\\DeepSeek Harness.exe';
const PROJECT = process.env.DSH_VIEWPORT_PROJECT || 'D:\\Coding\\Axns8888\\skill-repo';
const OUT = process.env.DSH_VIEWPORT_EVIDENCE || path.join('D:\\Coding\\Axns6666\\dsh-control-pc-win', 'dist', 'viewport', 'evidence');
function callMcp(child, id, method, params) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error('MCP timeout: ' + method)), 60000);
    const onData = chunk => {
      pending += chunk.toString();
      let i;
      while ((i = pending.indexOf('\n')) >= 0) {
        const line = pending.slice(0, i); pending = pending.slice(i + 1);
        let msg; try { msg = JSON.parse(line); } catch { continue; }
        if (msg.id === id) { clearTimeout(timer); child.stdout.off('data', onData); if (msg.error) reject(Error(JSON.stringify(msg.error))); else resolve(msg.result); }
      }
    };
    let pending = '';
    child.stdout.on('data', onData);
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
  });
}
function toolResult(res) {
  const text = res?.content?.find(c => c.type === 'text')?.text || '';
  try { return { ok: !res.isError, data: JSON.parse(text) }; } catch { return { ok: !res.isError, data: { raw: text.slice(0, 1000) } }; }
}
async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const env = {
    ...process.env,
    ELECTRON_RUN_AS_NODE: '1',
    WCU_DSH_HOST: '1',
    WCU_IMAGE_MODE: 'file',
    WCU_BROWSER_HEADLESS: '0',
    WCU_BROWSER_ENABLED: '1',
    WCU_COMPUTER_USE_ENABLED: '1',
  };
  delete env.NODE_OPTIONS;
  const child = spawn(ELECTRON, [path.join(PLUGIN, 'mcp', 'server.mjs')], { stdio: ['pipe', 'pipe', 'pipe'], env });
  let stderr = '';
  child.stderr.on('data', d => { stderr += d.toString(); });
  let id = 1;
  let tool = name => name;
  try {
    await callMcp(child, id++, 'initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'viewport-acceptance', version: '1' } });
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
    const listed = await callMcp(child, id++, 'tools/list', {});
    const names = (listed?.tools || []).map(t => t.name);
    const suffix = ['set_value','screenshot'].find(s => names.some(n => n.endsWith('_' + s)));
    const prefix = suffix ? names.find(n => n.endsWith('_' + suffix)).slice(0, -('_' + suffix).length) : '';
    tool = name => prefix ? prefix + '_' + name : name;
    const setSchema = (listed?.tools || []).find(t => t.name === tool('set_value'))?.inputSchema?.properties?.viewport;
    if (!setSchema) throw Error('installed plugin lacks viewport capability in set_value schema');
    const site = http.createServer((req, res) => {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end('<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>Viewport Fixture</title><body><h1>Viewport Fixture</h1><pre id="out"></pre><script>function measure(){return {width:innerWidth,height:innerHeight,outerWidth,outerHeight,dpr:devicePixelRatio,scale:visualViewport?.scale??null}};document.querySelector("#out").textContent=JSON.stringify(measure());document.title="Viewport "+innerWidth+"x"+innerHeight;</script></body></html>');
    });
    await new Promise(r => site.listen(0, '127.0.0.1', r));
    const url = 'http://127.0.0.1:' + site.address().port + '/';
    const planCmd = spawnSync(process.execPath, [path.join(PROJECT, 'skills', 'dsh-browser-execution', 'viewport.cjs'), 'plan', '--project', PROJECT], { encoding: 'utf8' });
    if (planCmd.status !== 0) throw Error('viewport plan failed: ' + planCmd.stderr);
    const plan = JSON.parse(planCmd.stdout);
    const target = plan.targets[0];
    const runCase = async (label, width, height) => {
      const startedAt = new Date().toISOString();
      const call = await callMcp(child, id++, 'tools/call', {
        name: tool('set_value'),
        arguments: { elementId: 'dsh:new-tab', value: url, viewport: { width, height, mode: 'isolated' }, observeAfter: 'none' },
      });
      const result = toolResult(call);
      const vp = result.data?.viewport ?? null;
      const tabId = result.data?.opened?.id ?? result.data?.tab?.id ?? null;
      let shot = null, shotFile = null;
      if (tabId && vp?.status === 'applied_verified') {
        const sc = toolResult(await callMcp(child, id++, 'tools/call', {
          name: tool('screenshot'),
          arguments: { browserTab: tabId, maxWidth: 0, fullPage: false },
        }));
        const img = sc.data?.screenshot ?? null;
        shotFile = path.join(OUT, label + '.png');
        if (img?.path && fs.existsSync(img.path)) fs.copyFileSync(img.path, shotFile);
        else if (typeof img === 'string' || img?.base64) fs.writeFileSync(shotFile, Buffer.from(typeof img === 'string' ? img : img.base64, 'base64'));
        else shotFile = null;
        shot = { width: img?.width ?? null, height: img?.height ?? null, cssScale: img?.cssScale ?? null, file: shotFile, ok: sc.ok };
      }
      const entry = { label, at: startedAt, url, requested: { width, height }, ok: result.ok && vp?.status === 'applied_verified', tabId, viewport: vp, screenshot: shot, verificationNote: result.data?.verificationNote ?? null };
      fs.appendFileSync(path.join(OUT, 'acceptance.jsonl'), JSON.stringify(entry) + '\n');
      return entry;
    };
    const cases = [];
    for (let i = 1; i <= 3; i++) cases.push(await runCase('1920x1080-run' + i, target.width, target.height));
    cases.push(await runCase('1440x900-change', 1440, 900));
    cases.push(await runCase('7680x4320-mismatch', 7680, 4320));
    const health = spawnSync('pwsh', ['-NoProfile', '-Command', "$dpi=(Get-ItemProperty 'HKCU:\\Control Panel\\Desktop\\WindowMetrics' -Name AppliedDPI -ErrorAction SilentlyContinue).AppliedDPI; [PSCustomObject]@{os=(Get-CimInstance Win32_OperatingSystem).Caption; build=(Get-CimInstance Win32_OperatingSystem).BuildNumber; scale=if($dpi){[Math]::Round($dpi/96,2)}else{'unknown'}}"], { encoding: 'utf8' });
    const summary = { at: new Date().toISOString(), toolPrefix: prefix, plugin: path.join(PLUGIN, 'package.json'), plan: { enabled: plan.enabled, source: plan.source, target }, os: health.stdout.trim(), cases: cases.map(c => ({ label: c.label, ok: c.ok, status: c.viewport?.status, actual: c.viewport?.final || c.viewport?.actual, screenshot: c.screenshot, tabId: c.tabId, at: c.at })), stderrTail: stderr.slice(-500) };
    fs.writeFileSync(path.join(OUT, 'summary.json'), JSON.stringify(summary, null, 2));
    console.log(JSON.stringify(summary, null, 2));
    site.close();
  } finally { child.kill(); }
}
main().catch(e => { console.error(e.message); process.exitCode = 1; });
