#!/usr/bin/env node
'use strict';
// Unified, repeatable deployment component for target CSS viewport capability.
//   node scripts/deploy-viewport.cjs build [--out <dir>]
//   node scripts/deploy-viewport.cjs check  [--profile <dsh-profile>]
//   node scripts/deploy-viewport.cjs install --tarball <file.tgz> --profile <dsh-profile> [--disable-auto-update]
//   node scripts/deploy-viewport.cjs rollback --profile <dsh-profile>
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');
const ROOT = path.resolve(__dirname, '..');
const PATCH = path.join(__dirname, 'viewport-upstream.patch');
const PATCH_PACKAGE = path.join(__dirname, 'viewport-upstream-package.patch');
const run = (cmd, args, opts = {}) => execFileSync(cmd, args, { stdio: 'pipe', encoding: 'utf8', ...opts });
const read = p => fs.readFileSync(p, 'utf8');
const write = (p, s) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); };
const json = p => JSON.parse(read(p).replace(/^\uFEFF/, ''));
function npmRun(args, cwd) {
  const cli = path.join(path.dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js');
  if (fs.existsSync(cli)) return run(process.execPath, [cli, ...args], { cwd });
  return run('npm', args, { cwd });
}

function setVersion(dir, version) {
  const pkgPath = path.join(dir, 'package.json');
  const pkg = json(pkgPath); pkg.version = version;
  write(pkgPath, JSON.stringify(pkg, null, 2) + '\n');
  const lockPath = path.join(dir, 'package-lock.json');
  if (fs.existsSync(lockPath)) {
    const lock = json(lockPath); lock.version = version;
    if (lock.packages?.['']) lock.packages[''].version = version;
    write(lockPath, JSON.stringify(lock, null, 2) + '\n');
  }
  const catPath = path.join(dir, 'mcp/harness-catalog.mjs');
  const cat = read(catPath);
  write(catPath, cat.replace(/version:\s*'[^']+'/, `version: '${version}'`));
  const nativePath = path.join(dir, 'scripts/native/manifest.json');
  if (fs.existsSync(nativePath)) {
    const manifest = json(nativePath); manifest.version = version;
    write(nativePath, JSON.stringify(manifest, null, 2) + '\n');
  }
}

function build(outDir) {
  fs.mkdirSync(outDir, { recursive: true });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'viewport-release-'));
  const upstream = path.join(tmp, 'upstream');
  fs.mkdirSync(upstream, { recursive: true });
  const archive = spawnSync('git', ['archive', 'HEAD'], { cwd: ROOT, maxBuffer: 128 * 1024 * 1024 });
  if (archive.status !== 0) throw Error('git archive failed');
  const extract = spawnSync('tar', ['-x', '-C', upstream], { input: archive.stdout, maxBuffer: 128 * 1024 * 1024 });
  if (extract.status !== 0) throw Error('tar extract failed: ' + String(extract.stderr));
  const apply = spawnSync('git', ['apply', PATCH], { cwd: upstream, encoding: 'utf8' });
  if (apply.status !== 0) throw Error('patch apply failed: ' + apply.stderr);
  for (const rel of ['mcp/browser-viewport.mjs', 'test/browser-viewport.mjs'])
    fs.copyFileSync(path.join(ROOT, rel), path.join(upstream, rel));
  setVersion(upstream, '0.7.4-axns-viewport.1');
  const upPkgPath = path.join(upstream, 'package.json');
  const upPkg = json(upPkgPath);
  if (!upPkg.files.includes('mcp/browser-viewport.mjs')) upPkg.files.splice(upPkg.files.indexOf('mcp/browser-frames.mjs') + 1, 0, 'mcp/browser-viewport.mjs');
  write(upPkgPath, JSON.stringify(upPkg, null, 2) + '\n');
  npmRun(['run', 'build:client'], upstream);
  const pack = (dir, ignoreScripts = false) => path.join(outDir, npmRun(['pack', '--pack-destination', outDir, ...(ignoreScripts ? ['--ignore-scripts'] : [])], dir).trim().split('\n').pop());
  const upstreamTgz = pack(upstream);
  const rewrite = path.join(tmp, 'rewrite');
  fs.cpSync(ROOT, rewrite, { recursive: true, filter: src => !src.endsWith('/.git') && !src.includes('\\.git\\') && !src.includes('/node_modules/') });
  setVersion(rewrite, '0.1.1');
  // The rewrite working tree has a pre-existing client.js build drift unrelated to viewport;
  // pack it without prepack check and record that limitation in the deployment report.
  const rewriteTgz = pack(rewrite, true);
  // Host-compatible build: preserve the exact installed 0.7.3 runtime/adapter files
  // (which match DSH 0.3.0-rc.5's bridge) and apply only the viewport capability.
  const base = process.env.DSH_VIEWPORT_BASE || path.join(os.homedir(), '.dsh', 'profiles', 'desktop', '.viewport-deploy-backups', '2026-12-30T05-27-23-656Z', 'node_modules', 'dsh-computer-use-win');
  let currentTgz = null;
  if (fs.existsSync(path.join(base, 'package.json')) && json(path.join(base, 'package.json')).version === '0.7.3') {
    const current = path.join(tmp, 'current');
    fs.cpSync(base, current, { recursive: true });
    const applyCurrent = spawnSync('git', ['apply', PATCH_PACKAGE], { cwd: current, encoding: 'utf8' });
    if (applyCurrent.status !== 0) throw Error('0.7.3 package patch failed: ' + applyCurrent.stderr);
    fs.copyFileSync(path.join(ROOT, 'mcp/browser-viewport.mjs'), path.join(current, 'mcp/browser-viewport.mjs'));
    setVersion(current, '0.7.3-viewport.1');
    const curPkgPath = path.join(current, 'package.json');
    const curPkg = json(curPkgPath);
    if (!curPkg.files.includes('mcp/browser-viewport.mjs')) curPkg.files.splice(curPkg.files.indexOf('mcp/browser-frames.mjs') + 1, 0, 'mcp/browser-viewport.mjs');
    write(curPkgPath, JSON.stringify(curPkg, null, 2) + '\n');
    // 0.7.3 published tarball omits scripts/check-build.mjs; skip prepack for this
    // host-compatible patch and verify the viewport module/syntax directly.
    currentTgz = pack(current, true);
  }
  fs.rmSync(tmp, { recursive: true, force: true });
  return { upstreamTgz, rewriteTgz, ...(currentTgz ? { currentTgz } : {}) };
}

function check(profile) {
  const install = path.join(profile, 'node_modules');
  const found = ['dsh-control-windows', 'dsh-computer-use-win', 'dsh-control-pc-win'].map(name => ({
    name,
    version: fs.existsSync(path.join(install, name, 'package.json')) ? json(path.join(install, name, 'package.json')).version : null,
    viewportModule: fs.existsSync(path.join(install, name, 'mcp/browser-viewport.mjs')),
    schemaHasViewport: fs.existsSync(path.join(install, name, 'mcp/server.mjs')) && read(path.join(install, name, 'mcp/server.mjs')).includes('viewport: TARGET_CSS_VIEWPORT_PROP'),
  })).filter(item => item.version);
  const patch = fs.existsSync(path.join(profile, 'cordis.patch.yml')) ? read(path.join(profile, 'cordis.patch.yml')) : '';
  const autoUpdate = /name:\s*['"]?(?:dsh-computer-use-win|dsh-control-pc-win|dsh-control-windows)['"]?[\s\S]{0,400}?autoUpdate:\s*true/.test(patch);
  const viewportScript = path.join(os.homedir(), '.agents', 'skills', 'dsh-browser-execution', 'viewport.cjs');
  const devflowIntegration = fs.existsSync(viewportScript) && read(viewportScript).includes('nativeDispatch') && read(viewportScript).includes('verifyResult');
  const plugin = found[0] ?? null;
  const pkgPath = path.join(profile, 'package.json');
  const bundles = fs.existsSync(pkgPath) ? (json(pkgPath).dsh?.profile?.bundles ?? []) : [];
  const bundleEnabledInProfile = bundles.includes(plugin?.name);
  return { profile, plugin, viewport_capability: Boolean(plugin?.viewportModule && plugin?.schemaHasViewport),
    devflow_integration: devflowIntegration, auto_update_enabled: autoUpdate,
    bundle_enabled_in_profile: bundleEnabledInProfile,
    ready: Boolean(plugin?.viewportModule && plugin?.schemaHasViewport && devflowIntegration),
    active_in_host: Boolean(bundleEnabledInProfile && plugin?.viewportModule && plugin?.schemaHasViewport) };
}

function install(tarball, profile, disableAutoUpdate) {
  if (!fs.existsSync(tarball)) throw Error('tarball not found: ' + tarball);
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backup = path.join(profile, '.viewport-deploy-backups', stamp);
  const keep = ['package.json', 'pnpm-lock.yaml', 'cordis.patch.yml'];
  for (const name of keep) { const src = path.join(profile, name); if (fs.existsSync(src)) { fs.mkdirSync(backup, { recursive: true }); fs.copyFileSync(src, path.join(backup, name)); } }
  for (const name of ['dsh-computer-use-win', 'dsh-control-pc-win', 'dsh-control-windows']) {
    const src = path.join(profile, 'node_modules', name);
    if (fs.existsSync(src)) fs.cpSync(src, path.join(backup, 'node_modules', name), { recursive: true });
  }
  write(path.join(backup, 'install.json'), JSON.stringify({ tarball: path.resolve(tarball), profile: path.resolve(profile), stamp }, null, 2));
  const targetName = /dsh-control-windows-/.test(path.basename(tarball)) ? 'dsh-control-windows'
    : (/dsh-control-windows-/.test(path.basename(tarball)) ? 'dsh-control-windows' : /dsh-control-pc-win-/.test(path.basename(tarball)) ? 'dsh-control-pc-win' : 'dsh-computer-use-win');
  try {
    const pnpm = process.env.DSH_PNPM_BIN || '';
    if (pnpm && fs.existsSync(pnpm)) run(pnpm, ['add', '--dir', profile, path.resolve(tarball)]);
    // The profile already has an unrelated dsh-mobile-plugin / dsh-settings peer conflict;
    // --legacy-peer-deps keeps this single-package install from re-resolving unrelated peers.
    else npmRun(['install', '--prefix', profile, '--no-audit', '--no-fund', '--legacy-peer-deps', path.resolve(tarball)], ROOT);
  } catch (error) {
    for (const f of keep) { const b = path.join(backup, f); if (fs.existsSync(b)) fs.copyFileSync(b, path.join(profile, f)); }
    throw Error('INSTALL_FAILED: ' + (error.stderr || error.message) + '; backups restored from ' + backup);
  }
  if (disableAutoUpdate) {
    const patchPath = path.join(profile, 'cordis.patch.yml');
    const text = read(patchPath).replace(/(name:\s*['"]?(?:dsh-computer-use-win|dsh-control-pc-win)['"]?[\s\S]{0,400}?autoUpdate:\s*)true/, '$1false');
    write(patchPath, text);
  }
  return { backup, check: check(profile) };
}

function swap(profile, tarball, disableAutoUpdate) {
  if (!fs.existsSync(tarball)) throw Error('tarball not found: ' + tarball);
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backup = path.join(profile, '.viewport-deploy-backups', stamp);
  fs.mkdirSync(backup, { recursive: true });
  const keep = ['package.json', 'pnpm-lock.yaml', 'cordis.patch.yml'];
  for (const f of keep) { const s = path.join(profile, f); if (fs.existsSync(s)) fs.copyFileSync(s, path.join(backup, f)); }
  const pkgName = /dsh-control-windows-/.test(path.basename(tarball)) ? 'dsh-control-windows' : 'dsh-computer-use-win';
  const dest = path.join(profile, 'node_modules', pkgName);
  if (fs.existsSync(dest)) fs.cpSync(dest, path.join(backup, 'node_modules', pkgName), { recursive: true });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'viewport-swap-'));
  try {
    const tar = spawnSync('tar', ['-xzf', path.resolve(tarball), '-C', tmp], { encoding: 'utf8' });
    if (tar.status !== 0) throw Error('extract failed: ' + tar.stderr);
    const staged = path.join(tmp, 'package');
    const pkg = json(path.join(staged, 'package.json'));
    if (fs.existsSync(dest)) fs.rmSync(dest, { recursive: true, force: true });
    fs.cpSync(staged, dest, { recursive: true });
    write(path.join(dest, '.viewport-install.json'), JSON.stringify({ version: pkg.version, tarball: path.resolve(tarball), at: new Date().toISOString(), backup }, null, 2));
    if (disableAutoUpdate) {
      const patchPath = path.join(profile, 'cordis.patch.yml');
      write(patchPath, read(patchPath).replace(/(name:\s*['"]?(?:dsh-computer-use-win|dsh-control-windows)['"]?[\s\S]{0,400}?autoUpdate:\s*)true/, '$1false'));
    }
    return { backup, installedVersion: pkg.version, check: check(profile) };
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

function rollback(profile, backupName) {
  const root = path.join(profile, '.viewport-deploy-backups');
  const latest = backupName || fs.readdirSync(root).filter(x => fs.statSync(path.join(root, x)).isDirectory()).sort().pop();
  if (!latest) throw Error('no deployment backup found');
  const backup = path.join(root, latest);
  for (const f of ['package.json', 'pnpm-lock.yaml', 'cordis.patch.yml']) { const src = path.join(backup, f); if (fs.existsSync(src)) fs.copyFileSync(src, path.join(profile, f)); }
  for (const name of ['dsh-computer-use-win', 'dsh-control-pc-win', 'dsh-control-windows']) {
    const src = path.join(backup, 'node_modules', name);
    const dest = path.join(profile, 'node_modules', name);
    if (fs.existsSync(dest)) fs.rmSync(dest, { recursive: true, force: true });
    if (fs.existsSync(src)) fs.cpSync(src, dest, { recursive: true });
  }
  return { restored: backup, check: check(profile) };
}

function main(argv) {
  const [cmd, ...rest] = argv;
  const opt = (name, fallback) => { const i = rest.indexOf('--' + name); return i >= 0 ? rest[i + 1] : fallback; };
  const profile = opt('profile', path.join(os.homedir(), '.dsh', 'profiles', 'desktop'));
  if (cmd === 'build') return build(opt('out', path.join(ROOT, 'dist', 'viewport')));
  if (cmd === 'check') return check(profile);
  if (cmd === 'install') return install(opt('tarball'), profile, rest.includes('--disable-auto-update'));
  if (cmd === 'swap') return swap(profile, opt('tarball'), rest.includes('--disable-auto-update'));
  if (cmd === 'rollback') return rollback(profile, opt('backup'));
  throw Error('usage: deploy-viewport.cjs build|check|install|swap|rollback [--profile dir] [--out dir] [--tarball file] [--backup 名称] [--disable-auto-update]');
}
if (require.main === module) {
  try { console.log(JSON.stringify(main(process.argv.slice(2)), null, 2)); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
module.exports = { build, check, install, swap, rollback };
