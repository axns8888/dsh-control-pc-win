// Full-trust 4th policy tier and permanent trusted-origin TTL contract tests.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const policySource = await readFile(new URL('../extension/access-policy.js', import.meta.url), 'utf8');
const store = new Map();
const sandbox = {
  crypto: globalThis.crypto,
  URL, Date, Math, Number, String, Object, Array, Set, Map, Error, JSON,
  chrome: { storage: { local: {
    async get(key) { return { [key]: store.get(key) }; },
    async set(bag) { for (const [k, v] of Object.entries(bag)) store.set(k, v); },
  } } },
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(policySource, sandbox);
const policy = sandbox.dshAccessPolicy.createAccessPolicy({ now: () => Date.now() });

assert.ok(sandbox.dshAccessPolicy.MODES.includes('full_trust'), 'full_trust must be a valid mode');
await policy.setMode('full_trust', { source: 'trusted_ui' });
assert.equal(policy.getEffectiveMode(), 'full_trust');

const permanent = await policy.addTrustedOrigin('http://localhost:3000', { permanent: true, source: 'trusted_ui' });
assert.equal(permanent.permanent, true);
assert.equal(permanent.expiresAt, null);
assert.equal(policy.isOriginTrusted('http://localhost:3000'), true);

const timed = await policy.addTrustedOrigin('http://192.168.1.10:8080', { ttlMs: 60 * 60 * 1000, source: 'trusted_ui' });
assert.equal(timed.expiresAt > Date.now(), true);
assert.equal(timed.permanent, undefined);

const persisted = store.get('dsh.local.accessPolicy');
assert.equal(persisted.trustedOrigins['http://localhost:3000'].permanent, true);
assert.equal(persisted.trustedOrigins['http://localhost:3000'].expiresAt, null);

const reloaded = sandbox.dshAccessPolicy.createAccessPolicy({ now: () => Date.now() + 10 * 365 * 24 * 60 * 60 * 1000 });
await reloaded.load();
assert.equal(reloaded.getPolicy().mode, 'full_trust');
assert.equal(reloaded.isOriginTrusted('http://localhost:3000'), true, 'Permanent trust must survive 10 years');
assert.equal(reloaded.isOriginTrusted('http://192.168.1.10:8080'), false, 'Timed trust must expire');

const debug = await readFile(new URL('../extension/debug-policy.js', import.meta.url), 'utf8');
assert.match(debug, /FULL_TRUST_MODE/);
const tabAccess = await readFile(new URL('../extension/tab-access.js', import.meta.url), 'utf8');
assert.match(tabAccess, /grantedBy: 'full_trust'/);

console.log(JSON.stringify({ passed: true, modes: sandbox.dshAccessPolicy.MODES, permanentTtl: true }));
