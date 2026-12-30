import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
const root = 'D:\\Coding\\Axns6666\\dsh-control-pc-win';
const ui = path.join(root, 'mcp/settings-web-ui.mjs');
let uiText = readFileSync(ui,'utf8');
uiText = uiText.replace("const viewportKeys = ['browserViewportEnabled', 'browserViewportDefaultMode', 'browserViewportScaleGuard'];", "const viewportKeys = ['browserViewportEnabled', 'browserViewportDefaultEnabled', 'browserViewportDefaultWidth', 'browserViewportDefaultHeight', 'browserViewportDefaultMode', 'browserViewportScaleGuard'];");
const enAnchor = "        browserViewportScaleGuard: { label: 'Viewport scale guard',";
const enAdd = "        browserViewportDefaultEnabled: { label: 'Default open size', desc: 'When enabled, new tabs without an explicit viewport open at the default width and height below and are verified; when off, only explicit caller viewports are applied.' },\n" +
          "        browserViewportDefaultWidth: { label: 'Default open width', desc: 'Default width in CSS pixels (320–7680); requires Default open size to be enabled.' },\n" +
          "        browserViewportDefaultHeight: { label: 'Default open height', desc: 'Default height in CSS pixels (240–4320); requires Default open size to be enabled.' },\n";
if (uiText.includes(enAnchor) && !uiText.includes("browserViewportDefaultEnabled: { label: 'Default open size'")) uiText = uiText.replace(enAnchor, enAdd + enAnchor);
writeFileSync(ui, uiText, 'utf8');
const files = execFileSync('git', ['ls-files','-z'], {encoding:'utf8',maxBuffer:64*1024*1024}).split('\0').filter(Boolean)
  .filter(f => !/\.(png|jpg|jpeg|gif|ico|webp|zip|tgz|dll|exe)$/i.test(f) && !f.startsWith('docs/wiki/') && f !== 'CHANGELOG.md' && f !== 'CONTRIBUTING.md');
const display = new Set(['client/strings/zh.json','client/strings/en.json','mcp/acl-hint.mjs','mcp/settings-web-ui.mjs','mcp/browser-extension.mjs','mcp/build-trust.mjs','extension/sw.js','mcp/doctor.mjs','mcp/settings-web.mjs','mcp/usage-history.mjs']);
let n=0;
for (const rel of files) {
  const abs = path.join(root, rel);
  let s; try { s = readFileSync(abs,'utf8'); } catch { continue; }
  if (!s.includes('DshControlPcWin')) continue;
  let t = s.split('DshControlPcWin').join('DshControlWindows');
  if (display.has(rel)) {
    if (rel.endsWith('.json')) t = t.replace(/("[^"]+":\s*")([^"]*)(DshControlWindows)([^"]*")/g, (m,a,b,c,d)=>a+b+'dsh-control-windows'+d);
    else t = t.split('DshControlWindows').join('dsh-control-windows');
  }
  if (t !== s) { writeFileSync(abs,t,'utf8'); n++; }
}
console.log('updated files:', n);
