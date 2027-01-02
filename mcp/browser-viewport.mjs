'use strict';
// Generic target CSS viewport capability for newly created browser tabs.
// Devflow passes a plain {width,height} target; this module never reads Devflow
// config. A target applies to an independent new window by default, and is
// measured through CDP Browser window bounds + Runtime.innerWidth/innerHeight.

export const VIEWPORT_STATUSES = Object.freeze(['unspecified', 'applied_verified', 'shared_window_preserved', 'mismatch', 'failed']);
export const VIEWPORT_MODES = Object.freeze(['isolated', 'reuse_matching']);
export const VIEWPORT_LIMITS = Object.freeze({ minWidth: 320, maxWidth: 7680, minHeight: 240, maxHeight: 4320 });
const MAX_ADJUST_ATTEMPTS = 2;
const SETTLE_DELAY_MS = 250;
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

export const VIEWPORT_SCALE_GUARDS = Object.freeze(['observe_only', 'require_1x']);

export function viewportSettings(env = process.env) {
  const enabled = (env.DSHCW_BROWSER_VIEWPORT_ENABLED ?? env.WCU_BROWSER_VIEWPORT_ENABLED ?? '1') !== '0';
  const defaultMode = env.DSHCW_BROWSER_VIEWPORT_DEFAULT_MODE ?? env.WCU_BROWSER_VIEWPORT_DEFAULT_MODE ?? 'isolated';
  const scaleGuard = env.DSHCW_BROWSER_VIEWPORT_SCALE_GUARD ?? env.WCU_BROWSER_VIEWPORT_SCALE_GUARD ?? 'observe_only';
  const defaultEnabled = env.DSHCW_BROWSER_VIEWPORT_DEFAULT_ENABLED === '1';
  const rawWidth = Number(env.DSHCW_BROWSER_VIEWPORT_DEFAULT_WIDTH ?? 1920);
  const rawHeight = Number(env.DSHCW_BROWSER_VIEWPORT_DEFAULT_HEIGHT ?? 1080);
  const defaultWidth = Number.isInteger(rawWidth) && rawWidth >= VIEWPORT_LIMITS.minWidth && rawWidth <= VIEWPORT_LIMITS.maxWidth ? rawWidth : 1920;
  const defaultHeight = Number.isInteger(rawHeight) && rawHeight >= VIEWPORT_LIMITS.minHeight && rawHeight <= VIEWPORT_LIMITS.maxHeight ? rawHeight : 1080;
  return { enabled, defaultMode: VIEWPORT_MODES.includes(defaultMode) ? defaultMode : 'isolated',
    scaleGuard: VIEWPORT_SCALE_GUARDS.includes(scaleGuard) ? scaleGuard : 'observe_only',
    defaultEnabled, defaultWidth, defaultHeight };
}

export function parseViewportRequest(raw, settings = {}) {
  if (raw === undefined || raw === null) {
    if (settings.enabled !== false && settings.defaultEnabled) {
      const width = Number(settings.defaultWidth ?? 1920);
      const height = Number(settings.defaultHeight ?? 1080);
      const mode = settings.defaultMode ?? 'isolated';
      if (Number.isInteger(width) && Number.isInteger(height) &&
          width >= VIEWPORT_LIMITS.minWidth && width <= VIEWPORT_LIMITS.maxWidth &&
          height >= VIEWPORT_LIMITS.minHeight && height <= VIEWPORT_LIMITS.maxHeight &&
          VIEWPORT_MODES.includes(mode)) return { width, height, mode };
    }
    return null;
  }
  if (settings.enabled === false)
    throw new Error('INVALID_VIEWPORT: target CSS viewport capability is disabled on this device');
  if (typeof raw !== 'object' || Array.isArray(raw))
    throw new Error('INVALID_VIEWPORT: viewport must be an object with integer width and height');
  const { width, height, mode = settings.defaultMode ?? 'isolated' } = raw;
  if (!Number.isInteger(width) || !Number.isInteger(height) ||
      width < VIEWPORT_LIMITS.minWidth || width > VIEWPORT_LIMITS.maxWidth ||
      height < VIEWPORT_LIMITS.minHeight || height > VIEWPORT_LIMITS.maxHeight)
    throw new Error(`INVALID_VIEWPORT: width must be ${VIEWPORT_LIMITS.minWidth}–${VIEWPORT_LIMITS.maxWidth} and height ${VIEWPORT_LIMITS.minHeight}–${VIEWPORT_LIMITS.maxHeight} integers`);
  if (!VIEWPORT_MODES.includes(mode))
    throw new Error(`INVALID_VIEWPORT: mode must be one of ${VIEWPORT_MODES.join(', ')}`);
  return { width, height, mode };
}

export function viewportUnspecifiedResult() {
  return { status: 'unspecified', requested: null, actual: null, applied: false, windowType: null, verification: 'not_requested' };
}

const finiteOrNull = value => Number.isFinite(Number(value)) ? Number(value) : null;

export async function measureViewport(lane, tab) {
  let size = null;
  try {
    const res = await lane.send(tab, 'Runtime.evaluate', {
      expression: '({width:innerWidth,height:innerHeight,outerWidth:outerWidth,outerHeight:outerHeight,devicePixelRatio:devicePixelRatio,visualViewportScale:visualViewport?.scale??null})',
      returnByValue: true,
    }, 3000);
    size = res?.result?.value ?? null;
  } catch { }
  let windowId = null, windowBounds = null;
  try {
    const res = await tab.browser.cdp.send('Browser.getWindowForTarget', { targetId: tab.targetId }, undefined, 3000);
    windowId = Number.isSafeInteger(Number(res?.windowId)) ? Number(res.windowId) : null;
    windowBounds = res?.bounds ?? null;
  } catch { }
  if (!size || !Number.isFinite(Number(size.width)) || !Number.isFinite(Number(size.height))) return null;
  const width = Number(size.width), height = Number(size.height);
  const outerWidth = finiteOrNull(size.outerWidth), outerHeight = finiteOrNull(size.outerHeight);
  return {
    width, height,
    outerWidth, outerHeight,
    chromeWidth: outerWidth !== null ? outerWidth - width : null,
    chromeHeight: outerHeight !== null ? outerHeight - height : null,
    devicePixelRatio: finiteOrNull(size.devicePixelRatio),
    visualViewportScale: finiteOrNull(size.visualViewportScale),
    windowId,
    windowBounds: windowBounds ? {
      left: finiteOrNull(windowBounds.left), top: finiteOrNull(windowBounds.top),
      width: finiteOrNull(windowBounds.width), height: finiteOrNull(windowBounds.height),
      windowState: windowBounds.windowState ?? null,
    } : null,
  };
}

function matchesTarget(actual, target) {
  return Boolean(actual && actual.width === target.width && actual.height === target.height);
}

async function windowIdOf(lane, tab) {
  try {
    const res = await tab.browser.cdp.send('Browser.getWindowForTarget', { targetId: tab.targetId }, undefined, 2000);
    return Number.isSafeInteger(Number(res?.windowId)) ? Number(res.windowId) : null;
  } catch { return null; }
}

// Never resize a window shared with another live tab: one native window's tabs
// share their CSS viewport, so resizing it would alter another task's page.
export async function windowHasOtherTabs(lane, browser, tab) {
  const ownId = await windowIdOf(lane, tab);
  if (!ownId) return true;
  let checked = 0;
  for (const other of lane.tabs.values()) {
    if (other === tab || other.closed || other.browser !== browser || !other.targetId) continue;
    if (++checked > 32) break;
    if (await windowIdOf(lane, other) === ownId) return true;
  }
  return false;
}

export async function selectMatchingReuseTab(lane, browser, target, sessionId, excludeKey) {
  if (!browser || browser.source !== 'agent') return null;
  let checked = 0;
  for (const candidate of lane.tabs.values()) {
    if (candidate.closed || candidate.browser !== browser || candidate.key === excludeKey || !candidate.targetId) continue;
    if (candidate.ownerSessionId && sessionId && candidate.ownerSessionId !== sessionId) continue;
    if (++checked > 8) break;
    const actual = await measureViewport(lane, candidate);
    if (matchesTarget(actual, target) && actual.windowId !== null) return { tab: candidate, windowId: actual.windowId, actual };
  }
  return null;
}

export async function applyViewportToTab(lane, tab, target, options = {}) {
  const result = {
    status: 'failed',
    requested: { width: target.width, height: target.height },
    mode: target.mode,
    created: null,
    actual: null,
    final: null,
    attempts: 0,
    reused: Boolean(options.reused),
    applied: false,
    windowType: null,
    verification: 'measured',
    reason: null,
  };
  let current = null;
  try {
    if (options.reuseWindowId !== undefined) {
      const actualWindowId = await windowIdOf(lane, tab);
      if (actualWindowId !== options.reuseWindowId) {
        result.reason = 'VIEWPORT_REUSE_MISMATCH: the new tab did not open in the matching window; no shared window was resized.';
        result.actual = await measureViewport(lane, tab);
        return result;
      }
      result.windowType = 'isolated';
    } else {
      // A user's connected browser (extension/CDP) and any agent window that
      // already hosts another tab are shared: never resize their native window.
      const sharedWindow = options.sharedBySource === true || await windowHasOtherTabs(lane, tab.browser, tab);
      result.windowType = sharedWindow ? 'shared' : 'isolated';
      if (sharedWindow) {
        result.actual = await measureViewport(lane, tab);
        result.created = result.actual;
        if (options.preserveSharedWindow) {
          result.status = 'shared_window_preserved';
          result.reason = 'SHARED_WINDOW_PRESERVED: the new tab opened in an existing browser window; its native size and other tabs were left unchanged. Use dsh:new-tab for a dedicated size.';
          return result;
        }
        result.reason = 'VIEWPORT_WINDOW_NOT_ISOLATED: the new tab shares a native window with another tab; no shared window was resized.';
        return result;
      }
    }
    current = await measureViewport(lane, tab);
    result.created = current;
    result.actual = current;
    if (!current) {
      result.reason = 'VIEWPORT_MEASURE_FAILED: could not read innerWidth/innerHeight of the new tab.';
      return result;
    }
    if (matchesTarget(current, target)) {
      if (options.scaleGuard === 'require_1x' && (current.devicePixelRatio !== 1 || current.visualViewportScale !== 1)) {
        result.status = 'failed';
        result.reason = `VIEWPORT_SCALE_GUARD: devicePixelRatio=${current.devicePixelRatio ?? 'unknown'}, visualViewportScale=${current.visualViewportScale ?? 'unknown'}; require_1x is enabled.`;
        return result;
      }
      result.status = 'applied_verified';
      result.applied = true;
      return result;
    }
    if (!current.windowId || !current.windowBounds || current.windowBounds.width === null || current.windowBounds.height === null) {
      result.reason = 'VIEWPORT_WINDOW_UNKNOWN: Browser.getWindowForTarget returned no native window bounds.';
      return result;
    }
    for (let attempt = 1; attempt <= MAX_ADJUST_ATTEMPTS; attempt++) {
      const base = await measureViewport(lane, tab);
      if (!base || !base.windowBounds || base.windowBounds.width === null || base.windowBounds.height === null) {
        result.reason = 'VIEWPORT_MEASURE_FAILED: could not re-read the CSS viewport or window bounds.';
        break;
      }
      const nextWidth = Math.round(base.windowBounds.width + (target.width - base.width));
      const nextHeight = Math.round(base.windowBounds.height + (target.height - base.height));
      const bounds = {
        ...(base.windowBounds.left !== null ? { left: base.windowBounds.left } : {}),
        ...(base.windowBounds.top !== null ? { top: base.windowBounds.top } : {}),
        width: nextWidth, height: nextHeight, windowState: 'normal',
      };
      await tab.browser.cdp.send('Browser.setWindowBounds', { windowId: base.windowId, bounds }, undefined, 3000);
      await delay(SETTLE_DELAY_MS);
      current = await measureViewport(lane, tab);
      result.actual = current;
      result.attempts = attempt;
      if (matchesTarget(current, target)) {
        if (options.scaleGuard === 'require_1x' && (current.devicePixelRatio !== 1 || current.visualViewportScale !== 1)) {
          result.status = 'failed';
          result.reason = `VIEWPORT_SCALE_GUARD: devicePixelRatio=${current.devicePixelRatio ?? 'unknown'}, visualViewportScale=${current.visualViewportScale ?? 'unknown'}; require_1x is enabled.`;
          return result;
        }
        result.status = 'applied_verified';
        result.applied = true;
        result.reason = null;
        return result;
      }
    }
    result.status = 'mismatch';
    result.reason = `VIEWPORT_MISMATCH: target CSS viewport ${target.width}×${target.height}, measured ${current ? current.width + '×' + current.height : 'unknown'}; window chrome, display scaling or screen limits prevented an exact match.`;
    return result;
  } catch (error) {
    result.status = 'failed';
    result.reason = error?.message ? `VIEWPORT_APPLY_FAILED: ${error.message}` : 'VIEWPORT_APPLY_FAILED: unknown error';
    result.actual = result.actual ?? await measureViewport(lane, tab).catch(() => null);
    return result;
  }
}

export async function finalizeViewportAfterNavigation(lane, tab, target, result) {
  if (!result || !target) return result;
  const actual = await measureViewport(lane, tab);
  result.final = actual;
  if (result.status === 'shared_window_preserved') {
    result.actual = result.actual ?? actual;
  } else if (result.status === 'applied_verified' && !matchesTarget(actual, target)) {
    result.status = 'mismatch';
    result.applied = false;
    result.reason = `VIEWPORT_MISMATCH_AFTER_NAVIGATION: target ${target.width}×${target.height}, measured ${actual ? actual.width + '×' + actual.height : 'unknown'} after navigation.`;
  } else if (result.status !== 'applied_verified') {
    result.actual = result.actual ?? actual;
  }
  return result;
}

export function describeViewportResult(result) {
  if (!result) return viewportUnspecifiedResult();
  return result;
}

export class ViewportApplyError extends Error {
  constructor(result) {
    super(result.reason || 'VIEWPORT_FAILED');
    this.name = 'ViewportApplyError';
    this.code = result.status === 'mismatch' ? 'VIEWPORT_MISMATCH' : 'VIEWPORT_FAILED';
    this.viewportResult = result;
  }
}
