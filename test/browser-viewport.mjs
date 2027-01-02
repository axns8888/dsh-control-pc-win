import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseViewportRequest, viewportUnspecifiedResult, measureViewport, applyViewportToTab,
  finalizeViewportAfterNavigation, selectMatchingReuseTab, windowHasOtherTabs,
  ViewportApplyError, VIEWPORT_STATUSES, viewportSettings, parseViewportRequest as parseWithSettings, applyViewportToTab as applyWithGuard,
} from '../mcp/browser-viewport.mjs';

function fakeTab(key = 't1', { width = 1636, height = 989, outerWidth = 1652, outerHeight = 1064, dpr = 1, scale = 1, bounds = null, windowId = 77, browser = null } = {}) {
  return { key, targetId: 'target-' + key, url: 'https://fixture.test/', closed: false,
    browser: browser ?? { source: 'agent', cdp: { send: async () => ({}) } },
    _state: { width, height, outerWidth, outerHeight, dpr, scale, windowId, bounds: bounds ?? { left: 0, top: 0, width: outerWidth, height: outerHeight, windowState: 'normal' } },
    _calls: [],
  };
}

function fakeLane(...tabs) {
  const lane = {
    tabs: new Map(tabs.map(t => [t.key, t])),
    async send(tab, method, params) {
      tab._calls.push({ method, params });
      assert.equal(method, 'Runtime.evaluate');
      const s = tab._state;
      return { result: { value: { width: s.width, height: s.height, outerWidth: s.outerWidth, outerHeight: s.outerHeight, devicePixelRatio: s.dpr, visualViewportScale: s.scale } } };
    },
  };
  for (const tab of tabs) {
    tab.browser.cdp.send = async (method, params) => {
      tab._calls.push({ method, params });
      if (method === 'Browser.getWindowForTarget') return { windowId: tab._state.windowId, bounds: { ...tab._state.bounds } };
      if (method === 'Browser.setWindowBounds') {
        const s = tab._state;
        s.bounds = { ...params.bounds };
        s.outerWidth = params.bounds.width; s.outerHeight = params.bounds.height;
        s.width += params.bounds.width - s.bounds.width;
        return {};
      }
      if (method === 'Target.closeTarget') return { success: true };
      throw new Error('unexpected CDP method ' + method);
    };
  }
  return lane;
}

// The fake above adjusts width after replacing bounds; keep a simple explicit model instead.
function resetFakeCdp(tabs) {
  for (const tab of tabs) {
    tab.browser.cdp.send = async (method, params) => {
      tab._calls.push({ method, params });
      const s = tab._state;
      if (method === 'Browser.getWindowForTarget') return { windowId: s.windowId, bounds: { ...s.bounds } };
      if (method === 'Browser.setWindowBounds') {
        const prevWidth = s.bounds.width, prevHeight = s.bounds.height;
        s.bounds = { ...params.bounds };
        s.width = Math.max(0, s.width + (params.bounds.width - prevWidth));
        s.height = Math.max(0, s.height + (params.bounds.height - prevHeight));
        s.outerWidth = params.bounds.width; s.outerHeight = params.bounds.height;
        return {};
      }
      if (method === 'Target.closeTarget') return { success: true };
      throw new Error('unexpected CDP method ' + method);
    };
  }
}

test('target CSS viewport validation and unspecified status', () => {
  assert.equal(parseViewportRequest(undefined), null);
  assert.equal(parseViewportRequest(null), null);
  assert.deepEqual(parseViewportRequest({ width: 1920, height: 1080 }), { width: 1920, height: 1080, mode: 'isolated' });
  assert.equal(viewportUnspecifiedResult().status, 'unspecified');
  assert.ok(VIEWPORT_STATUSES.includes('applied_verified'));
  assert.ok(VIEWPORT_STATUSES.includes('shared_window_preserved'));
  for (const bad of [{ width: 100, height: 800 }, { width: 1920, height: 100 }, { width: 1920.5, height: 1080 }, { width: 1920, height: 1080, mode: 'steal' }, '1920x1080', []])
    assert.throws(() => parseViewportRequest(bad), /INVALID_VIEWPORT/);
});

test('isolated window applies and measures target CSS viewport', async () => {
  const tab = fakeTab(); const lane = fakeLane(tab); resetFakeCdp([tab]);
  const result = await applyViewportToTab(lane, tab, { width: 1920, height: 1080, mode: 'isolated' });
  assert.equal(result.status, 'applied_verified');
  assert.equal(result.applied, true);
  assert.equal(result.windowType, 'isolated');
  assert.equal(result.actual.width, 1920); assert.equal(result.actual.height, 1080);
  assert.equal(result.created.width, 1636);
  assert.equal(result.actual.chromeWidth, 16); assert.equal(result.actual.chromeHeight, 75);
  assert.equal(result.actual.windowBounds.width, 1936); assert.equal(result.actual.windowBounds.height, 1155);
  assert.equal(result.actual.devicePixelRatio, 1); assert.equal(result.actual.visualViewportScale, 1);
  assert.equal(result.attempts, 1);
  assert.ok(tab._calls.some(c => c.method === 'Browser.setWindowBounds'));
  const applied = await finalizeViewportAfterNavigation(lane, tab, { width: 1920, height: 1080 }, result);
  assert.equal(applied.status, 'applied_verified'); assert.equal(applied.final.width, 1920);
});

test('exact-size existing window is reusable only when session matches', async () => {
  const existing = fakeTab('t1', { width: 1920, height: 1080, outerWidth: 1936, outerHeight: 1154, windowId: 88 });
  existing.ownerSessionId = 'session-a';
  const lane = fakeLane(existing); resetFakeCdp([existing]);
  const target = parseViewportRequest({ width: 1920, height: 1080, mode: 'reuse_matching' });
  assert.equal(await selectMatchingReuseTab(lane, existing.browser, target, 'session-b', null), null);
  assert.equal((await selectMatchingReuseTab(lane, existing.browser, target, 'session-a', null))?.tab, existing);
  const reused = await applyViewportToTab(lane, existing, target, { reused: true, reuseWindowId: 88 });
  assert.equal(reused.status, 'applied_verified'); assert.equal(reused.attempts, 0); assert.equal(reused.reused, true);
});

test('shared native window is never resized', async () => {
  const browser = { source: 'agent', cdp: { send: async () => ({}) } };
  const a = fakeTab('t1', { browser }); const b = fakeTab('t2', { windowId: 77, browser });
  const lane = fakeLane(a, b); resetFakeCdp([a, b]);
  assert.equal(await windowHasOtherTabs(lane, a.browser, a), true);
  const result = await applyViewportToTab(lane, a, parseViewportRequest({ width: 1920, height: 1080 }));
  assert.equal(result.status, 'failed');
  assert.equal(result.applied, false);
  assert.equal(result.windowType, 'shared');
  assert.match(result.reason, /VIEWPORT_WINDOW_NOT_ISOLATED/);
  assert.equal(a._calls.some(c => c.method === 'Browser.setWindowBounds'), false);
});

test('device default size preserves a shared user window without resizing', async () => {
  const browser = { source: 'extension', cdp: { send: async () => ({}) } };
  const admin = fakeTab('t1', { width: 1440, height: 900, outerWidth: 1456, outerHeight: 975, windowId: 77, browser });
  const opened = fakeTab('t2', { width: 1440, height: 900, outerWidth: 1456, outerHeight: 975, windowId: 77, browser });
  const lane = fakeLane(admin, opened); resetFakeCdp([admin, opened]);
  const target = parseViewportRequest({ width: 1920, height: 1080 });
  const result = await applyViewportToTab(lane, opened, target, { sharedBySource: true, preserveSharedWindow: true });
  assert.equal(result.status, 'shared_window_preserved');
  assert.equal(result.applied, false);
  assert.equal(result.windowType, 'shared');
  assert.deepEqual(result.requested, { width: 1920, height: 1080 });
  assert.equal(result.actual.width, 1440); assert.equal(result.actual.height, 900);
  assert.equal(result.created.width, 1440);
  assert.equal(result.attempts, 0);
  assert.equal(result.reason.includes('VIEWPORT_WINDOW_NOT_ISOLATED'), false);
  assert.equal(opened._calls.some(c => c.method === 'Browser.setWindowBounds'), false);
  assert.equal(admin._state.width, 1440); assert.equal(admin._state.height, 900);
  const final = await finalizeViewportAfterNavigation(lane, opened, target, result);
  assert.equal(final.status, 'shared_window_preserved');
  assert.equal(final.applied, false);
  assert.equal(final.final.width, 1440); assert.equal(final.final.height, 900);
});

test('sharedBySource alone preserves an extension window even without CDP window commands', async () => {
  const browser = { source: 'extension', cdp: { send: async () => { throw new Error('unknown command'); } } };
  const opened = fakeTab('t2', { width: 1280, height: 720, outerWidth: 1296, outerHeight: 795, browser });
  const lane = fakeLane(opened);
  const result = await applyViewportToTab(lane, opened, parseViewportRequest({ width: 1920, height: 1080 }), { sharedBySource: true, preserveSharedWindow: true });
  assert.equal(result.status, 'shared_window_preserved');
  assert.equal(result.applied, false);
  assert.equal(result.windowType, 'shared');
  assert.equal(result.actual.width, 1280); assert.equal(result.actual.height, 720);
  assert.equal(opened._calls.some(c => c.method === 'Browser.setWindowBounds'), false);
});

test('unreachable target fails explicitly without infinite retries', async () => {
  const tab = fakeTab('t1', { width: 320, height: 240, outerWidth: 336, outerHeight: 315 });
  const lane = fakeLane(tab); resetFakeCdp([tab]);
  tab.browser.cdp.send = async (method, params) => {
    if (method === 'Browser.getWindowForTarget') return { windowId: 77, bounds: { ...tab._state.bounds } };
    if (method === 'Browser.setWindowBounds') return {}; // screen clamps the window: no viewport change
    throw new Error('unexpected ' + method);
  };
  const result = await applyViewportToTab(lane, tab, { width: 1920, height: 1080, mode: 'isolated' });
  assert.equal(result.status, 'mismatch');
  assert.equal(result.attempts, 2);
  assert.equal(result.actual.width, 320);
  assert.match(result.reason, /VIEWPORT_MISMATCH/);
  await assert.rejects(async () => { if (result.status !== 'applied_verified') throw new ViewportApplyError(result); }, /VIEWPORT_MISMATCH/);
});

test('measurement failure reports failed status instead of guessing', async () => {
  const tab = fakeTab(); const lane = fakeLane(tab);
  lane.send = async () => { throw new Error('Runtime.evaluate failed'); };
  const result = await applyViewportToTab(lane, tab, { width: 1920, height: 1080, mode: 'isolated' });
  assert.equal(result.status, 'failed');
  assert.equal(result.actual, null);
  assert.match(result.reason, /VIEWPORT_MEASURE_FAILED/);
});

test('navigation that changes viewport is reported as mismatch', async () => {
  const tab = fakeTab('t1', { width: 1920, height: 1080, outerWidth: 1936, outerHeight: 1154 });
  const lane = fakeLane(tab); resetFakeCdp([tab]);
  const target = { width: 1920, height: 1080 };
  const result = await applyViewportToTab(lane, tab, target);
  assert.equal(result.status, 'applied_verified');
  tab._state.width = 1636;
  const final = await finalizeViewportAfterNavigation(lane, tab, target, result);
  assert.equal(final.status, 'mismatch');
  assert.equal(final.final.width, 1636);
  assert.match(final.reason, /VIEWPORT_MISMATCH_AFTER_NAVIGATION/);
});

test('device viewport settings control capability, default mode and scale guard', async () => {
assert.deepEqual(viewportSettings({}), { enabled: true, defaultMode: 'isolated', scaleGuard: 'observe_only', defaultEnabled: false, defaultWidth: 1920, defaultHeight: 1080 });
  assert.deepEqual(viewportSettings({ DSHCW_BROWSER_VIEWPORT_ENABLED: '0', DSHCW_BROWSER_VIEWPORT_DEFAULT_MODE: 'reuse_matching', DSHCW_BROWSER_VIEWPORT_SCALE_GUARD: 'require_1x' }),
    { enabled: false, defaultMode: 'reuse_matching', scaleGuard: 'require_1x', defaultEnabled: false, defaultWidth: 1920, defaultHeight: 1080 });
  assert.throws(() => parseWithSettings({ width: 1920, height: 1080 }, { enabled: false }), /capability is disabled/);
  assert.equal(parseWithSettings({ width: 1920, height: 1080 }, { defaultMode: 'reuse_matching' }).mode, 'reuse_matching');
  const browser = { source: 'agent', cdp: { send: async () => ({}) } };
  const tab = fakeTab('g1', { width: 1920, height: 1080, outerWidth: 1936, outerHeight: 1175, browser });
  const lane = fakeLane(tab);
  const ok = await applyWithGuard(lane, tab, { width: 1920, height: 1080, mode: 'isolated' }, { scaleGuard: 'require_1x' });
  assert.equal(ok.status, 'applied_verified');
  tab._state.dpr = 1.25;
  const blocked = await applyWithGuard(lane, tab, { width: 1920, height: 1080, mode: 'isolated' }, { scaleGuard: 'require_1x' });
  assert.equal(blocked.status, 'failed');
  assert.match(blocked.reason, /VIEWPORT_SCALE_GUARD/);
  const observed = await applyWithGuard(lane, tab, { width: 1920, height: 1080, mode: 'isolated' }, { scaleGuard: 'observe_only' });
  assert.equal(observed.status, 'applied_verified');
});

test('default open size from settings', () => {
  const off = viewportSettings({});
  assert.equal(off.defaultEnabled, false);
  assert.equal(parseViewportRequest(undefined, off), null);

  const on = viewportSettings({
    DSHCW_BROWSER_VIEWPORT_DEFAULT_ENABLED: '1',
    DSHCW_BROWSER_VIEWPORT_DEFAULT_WIDTH: '1366',
    DSHCW_BROWSER_VIEWPORT_DEFAULT_HEIGHT: '768',
    DSHCW_BROWSER_VIEWPORT_DEFAULT_MODE: 'reuse_matching',
  });
  assert.deepEqual(parseViewportRequest(undefined, on), { width: 1366, height: 768, mode: 'reuse_matching' });
  assert.deepEqual(parseViewportRequest({ width: 800, height: 600 }, on), { width: 800, height: 600, mode: 'reuse_matching' });
  assert.equal(parseViewportRequest(undefined, { ...on, enabled: false }), null);
});
