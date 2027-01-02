// Regression for shared user windows (real Edge extension) vs isolated DSH windows.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BrowserLane } from '../mcp/browser.mjs';

const DEFAULT_ENV = {
  ...process.env,
  DSHCW_BROWSER_VIEWPORT_DEFAULT_ENABLED: '1',
  DSHCW_BROWSER_VIEWPORT_DEFAULT_WIDTH: '1920',
  DSHCW_BROWSER_VIEWPORT_DEFAULT_HEIGHT: '1080',
};

function makeLane(browser, viewportState) {
  const lane = new BrowserLane({ env: { ...DEFAULT_ENV } });
  const calls = [];
  const state = { ...viewportState };
  let seq = 0;
  browser.cdp = {
    closed: false,
    async send(method, params) {
      calls.push({ method, params });
      if (method === 'Target.createTarget') return { targetId: `${browser.key}-target-${++seq}` };
      if (method === 'Target.closeTarget') return { success: true };
      if (browser.source === 'agent' && method === 'Browser.getWindowForTarget')
        return { windowId: state.windowId, bounds: { left: 0, top: 0, ...state.bounds, windowState: 'normal' } };
      if (browser.source === 'agent' && method === 'Browser.setWindowBounds') {
        const prev = state.bounds;
        state.bounds = { ...params.bounds };
        state.width += params.bounds.width - prev.width;
        state.height += params.bounds.height - prev.height;
        return {};
      }
      // The real Edge/Chrome extension does not implement CDP window commands.
      throw new Error(`${method} is not supported by the browser extension`);
    },
  };
  lane.send = async (tab, method) => {
    calls.push({ method, tab: tab.key });
    assert.equal(method, 'Runtime.evaluate');
    return { result: { value: { width: state.width, height: state.height, outerWidth: state.bounds.width, outerHeight: state.bounds.height, devicePixelRatio: 1, visualViewportScale: 1 } } };
  };
  lane.newTabBrowser = async () => browser;
  lane.session = async () => 'mock-session';
  lane.working = async () => {};
  lane.navigate = async () => ({});
  lane.settle = async () => {};
  lane.probeBrowserLiveness = () => ({ status: 'ok' });
  lane.syncUserTabs = () => {};
  return { lane, calls, state };
}

test('default size on a shared extension window keeps the user window and returns opened.id', async () => {
  const browser = { key: 'bext', name: 'Edge (extension)', source: 'extension', status: 'connected' };
  const { lane, calls } = makeLane(browser, { width: 1366, height: 768, bounds: { width: 1382, height: 843 }, windowId: 77 });
  try {
    const tab = await lane.openTab(undefined, 'https://fixture.test/', {}, null, { viewportExplicit: false });
    assert.ok(tab?.key, 'a usable tab id is returned');
    assert.notEqual(tab.closed, true);
    const vp = tab._viewportResult;
    assert.equal(vp.status, 'shared_window_preserved');
    assert.equal(vp.applied, false);
    assert.equal(vp.windowType, 'shared');
    assert.deepEqual(vp.requested, { width: 1920, height: 1080 });
    assert.equal(vp.actual.width, 1366); assert.equal(vp.actual.height, 768);
    assert.equal(vp.reason.includes('VIEWPORT_WINDOW_NOT_ISOLATED'), false);
    const create = calls.find(c => c.method === 'Target.createTarget');
    assert.equal(create?.params.newWindow, undefined, 'does not ask the extension to open a new window');
    assert.equal(calls.some(c => c.method === 'Browser.setWindowBounds'), false, 'never resizes the user window');
    assert.equal(calls.some(c => c.method === 'Target.closeTarget'), false, 'keeps the new tab open');
  } finally { lane.close(); }
});

test('explicit viewport on a shared extension window still fails strictly', async () => {
  const browser = { key: 'bext', name: 'Edge (extension)', source: 'extension', status: 'connected' };
  const { lane, calls } = makeLane(browser, { width: 1366, height: 768, bounds: { width: 1382, height: 843 }, windowId: 77 });
  try {
    await assert.rejects(
      lane.openTab(undefined, 'https://fixture.test/', {}, null, { viewportExplicit: true }),
      /VIEWPORT_WINDOW_NOT_ISOLATED/);
    assert.equal(calls.some(c => c.method === 'Browser.setWindowBounds'), false);
    assert.equal(calls.some(c => c.method === 'Target.closeTarget'), true, 'the new tab is closed on failure');
  } finally { lane.close(); }
});

test('dsh:new-tab default size opens and verifies an isolated agent window', async () => {
  const browser = { key: 'bagent', name: 'Edge (agent)', source: 'agent', status: 'connected' };
  const { lane, calls, state } = makeLane(browser, { width: 1636, height: 989, bounds: { width: 1652, height: 1064 }, windowId: 99 });
  try {
    const tab = await lane.openTab('dsh', 'https://fixture.test/', {}, null, { viewportExplicit: false });
    assert.ok(tab?.key, 'a usable tab id is returned');
    const vp = tab._viewportResult;
    assert.equal(vp.status, 'applied_verified');
    assert.equal(vp.applied, true);
    assert.equal(vp.windowType, 'isolated');
    assert.equal(vp.actual.width, 1920); assert.equal(vp.actual.height, 1080);
    assert.equal(state.width, 1920); assert.equal(state.height, 1080);
    const create = calls.find(c => c.method === 'Target.createTarget');
    assert.equal(create?.params.newWindow, true, 'requests a dedicated native window');
    assert.equal(calls.some(c => c.method === 'Browser.setWindowBounds'), true);
    assert.equal(calls.some(c => c.method === 'Target.closeTarget'), false);
  } finally { lane.close(); }
});
