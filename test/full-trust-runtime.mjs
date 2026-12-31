// Runtime contract tests for the full_trust tier across policy, tab access, and risk guard.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const load = async (file, sandbox) => {
  const src = await readFile(new URL('../extension/' + file, import.meta.url), 'utf8');
  vm.runInContext(src, sandbox, { filename: file });
};

const store = new Map();
const sent = [];
const ev = () => ({ addListener() {}, removeListener() {}, hasListener: () => false });
const sandbox = {
  crypto: globalThis.crypto, URL, Date, Math, Number, String, Object, Array, Set, Map, Error, JSON, RegExp, Promise, Boolean,
  setTimeout, clearTimeout, console,
  chrome: {
    runtime: { id: 'lmggmipojkcogaflkojmpciaacecdkfh', getURL: p => 'chrome-extension://test/' + p, sendMessage: async () => {}, onMessage: ev(), onInstalled: ev(), getManifest: () => ({ version: '0.2.3' }) },
    storage: { local: { async get(key) { return { [key]: store.get(key) }; }, async set(bag) { for (const [k, v] of Object.entries(bag)) store.set(k, v); } } },
    i18n: { getMessage: (k, args) => k },
    tabs: { async get(id) { return { id, url: 'https://example.com/page', pendingUrl: '' }; }, async query() { return []; }, onUpdated: ev(), onRemoved: ev(), onAttached: ev(), onDetached: ev(), onActivated: ev(), onMoved: ev() },
    debugger: { attach: async () => {}, detach: async () => {}, sendCommand: async (...a) => { sent.push(a); return {}; }, onEvent: ev(), onDetach: ev() },
    windows: { onFocusChanged: ev(), getCurrent: async () => ({ id: 1 }), WINDOW_ID_CURRENT: -2 },
    alarms: { create() {}, clear() {}, onAlarm: ev() },
  },
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
await load('access-policy.js', sandbox);
await load('tab-access.js', sandbox);
await load('debug-policy.js', sandbox);

const policy = sandbox.dshAccessPolicy;
const tabAccess = sandbox.dshTabAccess;
const debugPolicy = sandbox.dshDebugPolicy;

// Baseline: balanced tier still blocks Class A/B and tab approval.
await policy.setMode('balanced', { source: 'trusted_ui' });
const blocked = debugPolicy.evaluateRiskGuard({ actionKind: 'click', buttonType: 'submit', text: '立即支付 删除账号', origin: 'https://example.com' }, {});
assert.equal(blocked.allowed, false, 'Balanced must reject Class A destructive/financial action');
await assert.rejects(() => tabAccess.requireTab(42, { tab: { id: 42, url: 'https://example.com/page' }, isWrite: true, isCrossOrigin: true }), /TAB_APPROVAL_REQUIRED/);

// Full trust: global tier skips confirmation prompts for every site.
await policy.setMode('full_trust', { source: 'trusted_ui' });
assert.equal(policy.getEffectiveMode(), 'full_trust');
const highRisk = debugPolicy.evaluateRiskGuard({ actionKind: 'click', buttonType: 'submit', text: '立即支付 永久删除账号', origin: 'https://unlisted.example.org' }, {});
assert.equal(highRisk.allowed, true);
assert.equal(highRisk.reason, 'FULL_TRUST_MODE');
const formSubmit = debugPolicy.evaluateRiskGuard({ actionKind: 'form_submit', method: 'Input.dispatchKeyEvent', key: 'Enter', origin: 'https://unlisted.example.org' }, {});
assert.equal(formSubmit.allowed, true);
const grant = await tabAccess.requireTab(42, { tab: { id: 42, url: 'https://example.com/page' }, isWrite: true, isCrossOrigin: true, isSubframe: true, isDownload: true });
assert.equal(grant.grantedBy, 'full_trust');
assert.equal(grant.access, 'read_write');
assert.equal(grant.allowDownload, true);

  // Native file picker upload remains a hard Class A guard; beforeunload dialog bypasses in full_trust.
  const sendMock = async () => ({ ok: true });
  await assert.rejects(() => debugPolicy.command('DOM.setFileInputFiles', { files: ['/tmp/a.txt'], nodeId: 1 }, sendMock, () => {}, () => 1, {}), err => err.code === 'HIGH_RISK_CLASS_A' && err.reason === 'HIGH_RISK_FILE_UPLOAD');
  await debugPolicy.command('Page.handleJavaScriptDialog', { accept: true }, sendMock, () => {}, () => 1, { openDialog: { type: 'beforeunload' }, origin: 'https://example.com' });

console.log(JSON.stringify({ passed: true, fullTrustRiskGuard: true, fullTrustTabGrant: true, fullTrustHardGates: true }));
