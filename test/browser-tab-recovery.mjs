// Extension reload must not permanently invalidate a still-open page tab.
import assert from 'node:assert/strict';
import { BrowserLane } from '../mcp/browser.mjs';

const lane = new BrowserLane({ env: {} });
const browser = { key: 'b65acd1c960544f7c', source: 'extension', cdp: {} };
const info = { targetId: 'target-login', title: '登录', url: 'http://192.168.3.250:16000/login' };
const tab = lane.tabFor(browser, info);
lane.cleanupClosedTab(tab);
assert.equal(tab.closed, true);

lane.discover = async () => [browser];
lane.pages = async () => { lane.tabFor(browser, info); return [lane.tabs.get(tab.key)]; };
const revived = await lane.findTab(tab.key, {});
assert.equal(revived.key, tab.key);
assert.ok(!revived.closed);

// Re-reporting the same live target id also revives a cached closed tab.
lane.cleanupClosedTab(revived);
assert.equal(revived.closed, true);
lane.tabFor(browser, info);
assert.ok(!lane.tabs.get(tab.key).closed);

console.log(JSON.stringify({ passed: true, extensionReloadTabRecovery: true }));
