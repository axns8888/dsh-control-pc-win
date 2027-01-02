import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import electron from 'electron';

const REPO_ROOT = fileURLToPath(new URL('..', import.meta.url));
const root = await mkdtemp(path.join(os.tmpdir(), 'dshcw-v7-workbench-'));

function electronRunner() {
  const { app, BrowserWindow } = require('electron');
  const fs = require('node:fs');
  const path = require('node:path');
  const assert = require('node:assert/strict');

  app.commandLine.appendSwitch('disable-gpu');
  app.setPath('userData', path.join(process.env.DSHCW_V7_TEST_ROOT, 'user-data'));

  app.whenReady().then(async () => {
    const win = new BrowserWindow({
      show: false,
      width: 1024,
      height: 1280,
      webPreferences: {
        nodeIntegration: true,
        contextIsolation: false,
        sandbox: false,
        offscreen: true,
        backgroundThrottling: false,
      },
    });

    const evalJs = async (code) => {
      try {
        return await win.webContents.executeJavaScript(code);
      } catch (error) {
        throw new Error('Workbench renderer evaluation failed: ' + code.slice(0, 220) + '\n' + error.message, { cause: error });
      }
    };

    const waitFor = async (expr, timeoutMs = 10000) => {
      const end = Date.now() + timeoutMs;
      while (Date.now() < end) {
        if (await evalJs('Boolean(' + expr + ')')) return;
        await new Promise((r) => setTimeout(r, 25));
      }
      throw new Error('Timed out waiting for: ' + expr);
    };

    await win.loadURL('data:text/html,<html><meta charset="utf-8"><body style="font-family:Arial;padding:16px;background:white;color:%231f2329"><div id="app"></div><div id="extra"></div></body></html>');

    // Bootstrap real React 18, ReactDOM (createPortal), ReactDOMClient (createRoot) and mcp/client.js
    await evalJs(
      'const nativeRequire = window.require;' +
      'window.__React = nativeRequire(' + JSON.stringify(process.env.DSHCW_REACT_ENTRY) + ');' +
      'window.__ReactDOM = nativeRequire(' + JSON.stringify(process.env.DSHCW_REACT_DOM_BASE) + ');' +
      'window.__ReactDOMClient = nativeRequire(' + JSON.stringify(process.env.DSHCW_REACT_DOM_CLIENT) + ');' +
      'window.require = undefined;' +
      'window.__dshcwUpdateDelayMs = -1;' +
      'window.__dshcwEnableTestHooks = true;' +
      'const lsMap = new Map();' +
      'Object.defineProperty(window, "localStorage", { value: { getItem: k => lsMap.has(k) ? lsMap.get(k) : null, setItem: (k, v) => lsMap.set(k, String(v)), removeItem: k => lsMap.delete(k), clear: () => lsMap.clear() }, configurable: true });' +
      'window.__copiedTexts = [];' +
      'Object.defineProperty(navigator, "clipboard", { value: { writeText: async t => { window.__copiedTexts.push(String(t)); } }, configurable: true });' +
      'window.__ModuleLoader__ = { load: entry => { window.clientModule = entry.factory(name => name === "react" ? window.__React : name === "react-dom" ? window.__ReactDOM : name === "react-dom/client" ? window.__ReactDOMClient : nativeRequire(name)); } };' +
      'void 0;'
    );

    await evalJs(fs.readFileSync(path.join(process.env.DSHCW_REPO_ROOT, 'mcp/client.js'), 'utf8'));

    // Set up comprehensive mock loopback APIs matching W2.3 mcp/dsh-plugin.mjs
    await evalJs(`
      window.__apiCalls = [];
      window.__doctorState = {
        ok: true,
        overall: 'error',
        checkedAt: Date.now(),
        summaryCounts: { ok: 2, warn: 1, error: 1 },
        layers: [
          { index: 1, id: 'desktop_backend', status: 'ok', summary: 'Desktop backend ready', detail: 'Normal privilege', fix: null, askDshPromptKey: null },
          { index: 2, id: 'extension_pipe', status: 'error', summary: 'Native messaging host missing', detail: 'Error 5 DACL', fix: { action: 'fix_native_host', labelKey: 'doctorFixNativeHost' }, askDshPromptKey: 'doctorAskDshPipe' },
          { index: 3, id: 'extension_connection', status: 'warn', summary: 'Stale browser handle', detail: 'Custom profile needs check', fix: { action: 'evict_dead_browser', labelKey: 'doctorEvictDeadBrowser' }, askDshPromptKey: null },
          { index: 4, id: 'target_probe', status: 'ok', summary: 'Target tab responsive', detail: '', fix: null, askDshPromptKey: null },
        ],
        fixActions: ['fix_native_host', 'evict_dead_browser'],
      };
      window.__handoffSnapshot = {
        ok: true,
        state: 'idle',
        privacyCurtain: false,
        active: null,
        current: null,
        bySession: {},
        revision: 1,
      };
      window.__experienceState = {
        ok: true,
        notes: 1,
        pending: 0,
        reviewing: false,
        apps: [
          {
            key: 'web:erp.example.com',
            label: 'ERP Portal',
            notes: [{ id: 'n-1', text: 'Wait for table spinner before export', kind: 'do', source: 'user', shown: 5, wins: 4, off: false }],
          },
        ],
        workflows: [
          {
            name: 'submit-expense',
            version: 2,
            origin: 'https://erp.example.com',
            appKey: 'web:erp.example.com',
            appLabel: 'ERP Portal',
            stepCount: 3,
            aliases: ['报销'],
            hasRiskySteps: true,
            needsRecheck: false,
            disabled: false,
            pendingDriftCount: 1,
            revision: 'rev-1',
            digest: 'sha256:wf1',
          },
        ],
      };
      window.__workflowDetail = {
        ok: true,
        name: 'submit-expense',
        revision: 'rev-1',
        digest: 'sha256:wf1',
        workflow: {
          name: 'submit-expense',
          version: 2,
          target: { origin: 'https://erp.example.com' },
          hasRiskySteps: true,
          parameters: [
            { key: 'orderCode', displayLabel: 'Order Code', required: true, sensitive: false, description: 'PO number' },
            { key: 'otpCode', displayLabel: 'One-Time Password', required: true, sensitive: true, description: 'Enter manually' },
          ],
          steps: [
            { type: 'navigate', textHint: 'Open ERP' },
            { type: 'fill', textHint: 'Order input', inputKey: 'orderCode' },
            { type: 'click', textHint: 'Submit order', risky: true },
          ],
        },
        stepStability: [
          { stability: 'high', fragile: false, bestScore: 96 },
          { stability: 'medium', fragile: false, bestScore: 74 },
          { stability: 'fragile', fragile: true, bestScore: 38 },
        ],
        driftLogs: [
          { driftId: 'dr-1', stepIndex: 2, status: 'pending', suggestedSelector: '[data-testid="submit-order-v2"]' },
        ],
      };
      window.__drafts = [
        { draftId: 'draft-1', title: 'Draft Login Check', expectedOrigin: 'https://erp.example.com', stepCount: 2, draftDigest: 'sha256:dr1' },
      ];
      window.__recipes = [
        {
          site: 'github-issues',
          title: 'GitHub Issues',
          source: 'builtin',
          domains: ['github.com'],
          commands: [{ name: 'list-open', summary: 'List open issues', readOnly: true }],
        },
      ];
      window.__downloads = [];
      URL.createObjectURL = (blob) => { window.__downloads.push(blob); return 'blob:dshcw-test'; };
      URL.revokeObjectURL = () => {};

      window.fetch = async (url, init = {}) => {
        const u = String(url);
        const method = String(init.method || 'GET').toUpperCase();
        const headers = init.headers || {};
        const body = init.body ? JSON.parse(init.body) : undefined;
        window.__apiCalls.push({ url: u, method, headers, body });

        const jsonRes = (status, data) => ({ status, ok: status >= 200 && status < 300, json: async () => data });

        if (u.startsWith('/dsh-control-windows/api/npm-update')) return jsonRes(404, {});
        if (u.startsWith('/dsh-control-windows/api/browser-extension')) return jsonRes(200, { ok: true, available: true, browsers: [] });
        if (u.startsWith('/dsh-control-windows/api/browser-signin')) return jsonRes(404, {});
        if (u.startsWith('/dsh-control-windows/api/handoff/stream')) return { status: 404, ok: false, body: null, json: async () => ({}) };

        if (u.startsWith('/dsh-control-windows/api/handoff')) {
          if (headers['x-dshcw-request'] !== '1') return jsonRes(403, { ok: false, error: 'FORBIDDEN' });
          if (method === 'GET') return jsonRes(200, window.__handoffSnapshot);
          if (method === 'POST') {
            if (body.op === 'pause') {
              const rec = {
                handoffId: 'hf-paused-1',
                state: 'paused_by_user',
                privacyCurtain: true,
                outcomeState: 'not_dispatched',
                riskLevel: 'medium',
                revision: 2,
                sessionId: body.sessionId || 'sess-1',
                where: { domain: 'erp.example.com', windowTitle: 'ERP Tab' },
                whatToDo: { headline: 'Paused by user', instruction: 'Finish manual step' },
              };
              window.__handoffSnapshot = { ok: true, state: 'paused_by_user', privacyCurtain: true, active: rec, current: rec, bySession: {}, revision: 2 };
              return jsonRes(200, { ok: true, state: 'paused_by_user', handoff: rec });
            }
            if (body.op === 'focus') return jsonRes(200, { ok: true, focused: true, handoff: window.__handoffSnapshot.active });
            if (body.op === 'complete' || body.op === 'approve_once' || body.op === 'stop') {
              const manual = window.__nextCompleteManualResume === true;
              window.__nextCompleteManualResume = false;
              window.__handoffSnapshot = { ok: true, state: 'idle', privacyCurtain: false, active: null, current: null, bySession: {}, revision: 3 };
              return jsonRes(200, {
                ok: true,
                state: 'idle',
                manualResumeRequired: manual,
                manualResumePrompt: manual ? 'Resume and inspect current page without re-submitting.' : undefined,
              });
            }
          }
        }

        if (u.startsWith('/dsh-control-windows/api/doctor')) {
          if (headers['x-dshcw-request'] !== '1') return jsonRes(403, { ok: false, error: 'FORBIDDEN' });
          if (method === 'GET') return jsonRes(200, window.__doctorState);
          if (method === 'POST' && body.op === 'fix') {
            window.__doctorState = {
              ...window.__doctorState,
              overall: 'ok',
              summaryCounts: { ok: 4, warn: 0, error: 0 },
              layers: window.__doctorState.layers.map((l) => ({ ...l, status: 'ok', fix: null, askDshPromptKey: null })),
              fixActions: [],
            };
            return jsonRes(200, window.__doctorState);
          }
        }

        if (u.startsWith('/dsh-control-windows/api/experience')) {
          if (headers['x-dshcw-request'] !== '1') return jsonRes(403, { ok: false, error: 'FORBIDDEN' });
          if (method === 'GET') return jsonRes(200, window.__experienceState);
          if (method === 'POST') {
            if (body.op === 'edit-note') {
              const app = window.__experienceState.apps.find((a) => a.key === body.key);
              const note = app?.notes.find((n) => n.id === body.id);
              if (note) { note.text = body.text; note.kind = body.kind; }
              return jsonRes(200, { ok: true });
            }
            if (body.op === 'create-note') {
              let app = window.__experienceState.apps.find((a) => a.key === body.key);
              if (!app) {
                app = { key: body.key, label: body.label || body.key, notes: [] };
                window.__experienceState.apps.push(app);
              }
              app.notes.push({ id: 'n-new-' + (app.notes.length + 1), text: body.text, kind: body.kind || 'do', source: 'user', shown: 0, wins: 0, off: false });
              window.__experienceState.notes += 1;
              return jsonRes(200, { ok: true });
            }
            return jsonRes(200, { ok: true });
          }
        }

        if (u.startsWith('/dsh-control-windows/api/workflows')) {
          if (headers['x-dshcw-request'] !== '1') return jsonRes(403, { ok: false, error: 'FORBIDDEN' });
          if (method === 'GET') {
            if (u.includes('op=list')) return jsonRes(200, { ok: true, workflows: window.__experienceState.workflows, drafts: window.__drafts, pendingDriftTotal: 1 });
            if (u.includes('op=detail')) return jsonRes(200, window.__workflowDetail);
            if (u.includes('op=draft-detail')) return jsonRes(200, { ok: true, draftDigest: 'sha256:dr1', draft: { ...(window.__drafts[0] || { draftId: 'draft-1', title: 'Draft Login Check', expectedOrigin: 'https://erp.example.com' }), steps: [{ type: 'navigate', urlTemplate: 'https://erp.example.com' }, { type: 'click', textHint: 'Submit' }] } });
            if (u.includes('op=export')) return jsonRes(200, { ok: true, filename: 'submit-expense.dsh-workflow.json', bundle: { schemaVersion: 'dsh-workflow-bundle/v1', workflow: { name: 'submit-expense' } } });
          }
          if (method === 'POST') {
            if (body.op === 'draft-from-turn') {
              const d = { draftId: 'draft-turn-42', title: 'Turn 42 Flow', expectedOrigin: 'https://erp.example.com', stepCount: 2, steps: [{ type: 'click', textHint: 'Go' }] };
              window.__drafts = [d];
              return jsonRes(200, { ok: true, draftId: d.draftId, stepCount: 2, draft: d });
            }
            if (body.op === 'workflow-repin') {
              window.__workflowDetail.driftLogs = [];
              window.__experienceState.workflows[0].pendingDriftCount = 0;
              return jsonRes(200, { ok: true });
            }
            if (body.op === 'workflow-values-ref') {
              if (body.values && Object.hasOwn(body.values, 'otpCode')) {
                return jsonRes(400, { ok: false, error: 'SENSITIVE_PARAM_REJECTED' });
              }
              return jsonRes(200, {
                ok: true,
                valuesRef: 'wval_77aabbcc',
                triggerPrompt: 'Run saved workflow "submit-expense" with valuesRef=wval_77aabbcc (do not print parameter values).',
              });
            }
            if (body.op === 'import-preview') {
              return jsonRes(200, {
                ok: true,
                previewToken: 'ptok_9988',
                summary: { title: 'Imported Chrome Flow' },
                permissions: {
                  origins: ['https://portal.example.com'],
                  stepCount: 4,
                  riskySteps: [3],
                  manualBarriers: [2],
                  fragileSteps: [],
                  nameConflict: false,
                },
              });
            }
            if (body.op === 'import-commit') {
              window.__experienceState.workflows.push({
                name: body.name || 'Imported Chrome Flow',
                version: 2,
                origin: 'https://portal.example.com',
                stepCount: 4,
                aliases: body.aliases || [],
                hasRiskySteps: true,
                disabled: false,
                revision: 'rev-2',
                digest: 'sha256:wf2',
              });
              return jsonRes(200, { ok: true, name: body.name });
            }
            if (body.op === 'draft-promote' || body.op === 'draft-discard') {
              window.__drafts = [];
              return jsonRes(200, { ok: true });
            }
          }
        }

        if (u.startsWith('/dsh-control-windows/api/recipes')) {
          if (headers['x-dshcw-request'] !== '1') return jsonRes(403, { ok: false, error: 'FORBIDDEN' });
          if (method === 'GET') {
            if (u.includes('op=list')) return jsonRes(200, { ok: true, recipes: window.__recipes });
            if (u.includes('op=detail')) return jsonRes(200, { ok: true, site: 'github-issues', manifest: { description: 'Read-only GitHub issues helper', commands: { 'list-open': { summary: 'List open issues' } } } });
          }
          if (method === 'POST') {
            if (body.op === 'dry-run') return jsonRes(200, { ok: true, steps: [{ type: 'navigate' }, { type: 'extract' }], previewUrls: ['https://github.com/org/repo/issues'] });
            if (body.op === 'eject') { window.__recipes[0].source = 'override'; return jsonRes(200, { ok: true }); }
            if (body.op === 'reset') { window.__recipes[0].source = 'builtin'; return jsonRes(200, { ok: true }); }
          }
        }

        if (u.startsWith('/dsh-control-windows/api/turn-report') && method === 'POST') {
          if (headers['x-dshcw-request'] !== '1') return jsonRes(403, { ok: false, error: 'FORBIDDEN' });
          return jsonRes(200, {
            ok: true,
            format: 'html',
            fileName: 'dsh-turn-report-20261212.html',
            filePath: 'C:/Users/me/Downloads/dsh-turn-report-20261212.html',
            opened: false,
            stepCount: body.calls?.length || 0,
            html: '<!doctype html><html><body>Turn Report</body></html>',
          });
        }

        if (u.startsWith('/dsh-control-windows/api/diagnostics') && method === 'POST') {
          if (headers['x-dshcw-request'] !== '1') return jsonRes(403, { ok: false, error: 'FORBIDDEN' });
          return jsonRes(200, { ok: true, fileName: 'dshcw-diag-070.zip', filePath: 'C:/Users/me/Downloads/dshcw-diag-070.zip', issueOpened: false });
        }

        if (u.startsWith('/dsh-control-windows/api/session-tools')) {
          const parsedUrl = new URL(u, 'http://127.0.0.1');
          const sid = parsedUrl.searchParams.get('sessionId') || 'sess-1';
          const custom = window.__sessionToolsMock?.[sid];
          if (custom) return jsonRes(200, { ok: true, sessionId: sid, ...custom });
          return jsonRes(200, { ok: true, sessionId: sid, computerUse: true, browser: true, globalComputerUse: true, globalBrowser: true });
        }

        return jsonRes(404, {});
      };

      window.writes = [];
      window.listeners = new Set();
      window.snapshot = {
        value: {
          computerUseEnabled: true,
          browserEnabled: true,
          showChatControls: true,
          desktopTarget: 'quiet',
          browserExtension: true,
          learningMode: 'explicit',
          mode: 'lite',
          preventSleepDuringTasks: false,
          indicatorEnabled: true,
          indicatorText: 'DSH 正在控制电脑',
          indicatorPosition: 'top',
          indicatorIdleMs: 800,
          stopShortcut: '',
        },
        revision: 1,
        writable: true,
      };
      window.scope = {
        getSnapshot: () => window.snapshot,
        subscribe: (fn) => { window.listeners.add(fn); return () => window.listeners.delete(fn); },
        load: async () => {},
        mutate: async (ops, revision) => {
          if (revision !== window.snapshot.revision) return false;
          window.writes.push(ops);
          const value = { ...window.snapshot.value };
          for (const op of ops) {
            if (op.op === 'unset') delete value[op.path[0]];
            else value[op.path[0]] = JSON.parse(JSON.stringify(op.value));
          }
          window.snapshot = { ...window.snapshot, value, revision: window.snapshot.revision + 1 };
          for (const fn of window.listeners) fn();
          return true;
        },
      };

      window.slotsMap = new Map();
      window.effects = [];
      window.sidebarTabs = [];
      window.sidebarDisposed = 0;

      window.makeCtx = (betterSidebarMode) => {
        const slots = {
          inject: (_name, factory) => {
            const out = factory();
            if (out && typeof out.next === 'function') for (const _ of out) {}
          },
          register: (entry, component) => {
            window.slotsMap.set(entry.name + ':' + (entry.key || entry.id || ''), { entry, component });
            return () => {};
          },
        };
        const ctx = {
          effect: (fn) => {
            const cleanup = fn();
            if (typeof cleanup === 'function') window.effects.push(cleanup);
          },
          locale: {
            register: (_ns, dict) => { window.dictionary = dict; return () => {}; },
            bind: () => (key) => window.dictionary.zh[key] ?? key,
          },
          slots,
          uiConversation: { events: { register: () => () => {} } },
          configForms: {
            get: () => window.scope,
            describe: () => ({ acceptView: () => {}, load: async () => {} }),
          },
          inject: (names, fn) => {
            if (names.includes('uiConversation') || names.includes('configForms')) fn(ctx);
          },
        };
        if (betterSidebarMode === 'present') {
          ctx.betterSidebar = {
            registerTab: (tab) => {
              window.sidebarTabs.push(tab);
              return () => { window.sidebarDisposed += 1; };
            },
          };
        } else if (betterSidebarMode === 'throws') {
          ctx.betterSidebar = {
            registerTab: () => { throw new Error('Simulated incompatible betterSidebar'); },
          };
        }
        return ctx;
      };

      // Suite 8 pre-check: missing & throwing betterSidebar must not throw
      window.clientModule.apply(window.makeCtx('missing'));
      window.clientModule.apply(window.makeCtx('throws'));
      for (const c of window.effects.splice(0)) c();

      // Strict Cordis Proxy regression: real DSH Desktop 2.0 throws on accessing
      // uninjected ctx properties (e.g. ctx.composer / ctx.betterSidebar).
      const allowedProps = new Set(['effect', 'inject', 'locale', 'slots', 'get', 'reflect']);
      const baseStrict = window.makeCtx('missing');
      const strictServices = new Map();
      baseStrict.get = (name) => strictServices.get(name);
      baseStrict.reflect = { get: (name) => strictServices.get(name) };
      const strictCordisCtx = new Proxy(baseStrict, {
        get(target, prop, receiver) {
          if (typeof prop === 'symbol' || allowedProps.has(prop)) return Reflect.get(target, prop, receiver);
          throw new Error('cannot get property "' + String(prop) + '" without inject');
        },
      });
      window.clientModule.apply(strictCordisCtx);
      for (const c of window.effects.splice(0)) c();

      // Also verify strict Cordis Proxy WITHOUT ctx.get() still fails safe.
      const bareStrict = window.makeCtx('missing');
      const bareStrictProxy = new Proxy(bareStrict, {
        get(target, prop, receiver) {
          if (typeof prop === 'symbol' || prop === 'effect' || prop === 'inject' || prop === 'locale' || prop === 'slots') {
            return Reflect.get(target, prop, receiver);
          }
          throw new Error('cannot get property "' + String(prop) + '" without inject');
        },
      });
      window.clientModule.apply(bareStrictProxy);
      for (const c of window.effects.splice(0)) c();

      // Primary apply with present betterSidebar
      window.mainCtx = window.makeCtx('present');
      window.clientModule.apply(window.mainCtx);

      window.tZh = (key) => window.dictionary.zh[key] ?? key;
      window.tEn = (key) => window.dictionary.en[key] ?? key;
      window.root = window.__ReactDOMClient.createRoot(document.getElementById('app'));
      window.extraRoot = window.__ReactDOMClient.createRoot(document.getElementById('extra'));
      const settingsSlot = window.slotsMap.get('settings.section:computer-use');
      window.root.render(window.__React.createElement(settingsSlot.component, { ...settingsSlot.entry.inject(), t: window.tZh }));
      void 0;
    `);

    // =========================================================================
    // Suite 1: Settings slim contract + 6 sections invariant + preventSleepDuringTasks
    // =========================================================================
    await waitFor("document.querySelectorAll('[data-dshcw-settings]>section').length === 7");
    const layoutCheck = await evalJs(`(() => {
      const root = document.querySelector('[data-dshcw-settings]');
      const community = document.querySelector('[data-dshcw-community]');
      const titleRow = document.querySelector('.dshcw-title-row');
      const promoAboveTitleDefault = Boolean(community && titleRow && community.getBoundingClientRect().bottom <= titleRow.getBoundingClientRect().top);
      const hadNative = root.hasAttribute('data-dshcw-native');
      root.setAttribute('data-dshcw-native', 'true');
      let nativeTitleOrder = null;
      let promoAboveTitleNative = false;
      let nativeCommunityBorder = null;
      try {
        nativeTitleOrder = getComputedStyle(titleRow).order;
        promoAboveTitleNative = Boolean(community && titleRow && community.getBoundingClientRect().bottom <= titleRow.getBoundingClientRect().top);
        nativeCommunityBorder = getComputedStyle(community).borderTopStyle;
      } finally {
        if (!hadNative) root.removeAttribute('data-dshcw-native');
      }
      return {
        sections: document.querySelectorAll('[data-dshcw-settings]>section').length,
        grids: Array.from(document.querySelectorAll('[data-dshcw-settings] .dshcw-grid')).map(g => g.children.length),
        takeoverFields: document.querySelectorAll('[data-dshcw-takeover] .dshcw-fields > *').length,
        presetsBars: document.querySelectorAll('[data-dshcw-presets]').length,
        presetButtons: document.querySelectorAll('[data-dshcw-preset]').length,
        densityControls: document.querySelectorAll('[data-dshcw-density]').length,
        titleLogoImg: document.querySelectorAll('.dshcw-title-row h2 img').length,
        hasDensityAttr: root.hasAttribute('data-density'),
        promoAboveTitleDefault,
        nativeTitleOrder,
        promoAboveTitleNative,
        nativeCommunityBorder,
      };
    })()`);
    assert.equal(layoutCheck.sections, 7, 'Settings page keeps exact 7 <section> cards');
    assert.deepEqual(layoutCheck.grids, [4, 2, 2, 2, 6, 2, 4], 'Settings .dshcw-grid child counts stay strictly invariant');
    assert.equal(layoutCheck.takeoverFields, 11, 'Takeover .dshcw-fields keeps exact 11 fields');
    assert.equal(layoutCheck.presetsBars, 0, 'Removed scene presets container must not render');
    assert.equal(layoutCheck.presetButtons, 0, 'Removed scene preset buttons must not render');
    assert.equal(layoutCheck.densityControls, 0, 'Removed density controls must not render');
    assert.equal(layoutCheck.titleLogoImg, 0, 'Title must not render dshcwLogo img');
    assert.equal(layoutCheck.hasDensityAttr, false, 'Removed data-density attribute must not be present');
    assert.equal(layoutCheck.promoAboveTitleDefault, true, '.dshcw-community stays above .dshcw-title-row in default mode');
    assert.notEqual(layoutCheck.nativeTitleOrder, '-1', 'Native host mode must not reorder .dshcw-title-row above .dshcw-community');
    assert.equal(layoutCheck.promoAboveTitleNative, true, '.dshcw-community stays above .dshcw-title-row in [data-dshcw-native] mode');
    assert.equal(layoutCheck.nativeCommunityBorder, 'none', 'Native host mode renders borderless .dshcw-community');

    // preventSleepDuringTasks switch writes to backend schema
    await evalJs("document.getElementById('dshcw-page-preventSleepDuringTasks').click()");
    await waitFor("window.snapshot.value.preventSleepDuringTasks === true");

    // =========================================================================
    // Suite 2: 4-Layer Doctor dashboard (issues-only by default, optional show-all, explicit fix + Ask DSH)
    // =========================================================================
    await waitFor("document.querySelectorAll('[data-dshcw-doctor-layer]').length === 2");
    const doctorInit = await evalJs(`({
      overall: document.querySelector('[data-dshcw-doctor]').getAttribute('data-dshcw-doctor'),
      ariaLabel: document.querySelector('[data-dshcw-doctor]').getAttribute('aria-label'),
      title: document.querySelector('[data-dshcw-doctor] .dshcw-region-title')?.textContent,
      recheckLabel: document.querySelector('[data-dshcw-doctor] [data-dshcw-doctor-recheck]')?.textContent,
      evictLabel: document.querySelector('[data-dshcw-doctor-fix="evict_dead_browser"]')?.textContent,
      layerIds: [...document.querySelectorAll('[data-dshcw-doctor-layer]')].map(n => n.getAttribute('data-dshcw-doctor-layer')),
      postFixesBeforeClick: window.__apiCalls.filter(c => c.url.includes('/api/doctor') && c.method === 'POST').length,
      hasAskDshPipe: Boolean(document.querySelector('[data-dshcw-doctor-ask-dsh=\"extension_pipe\"]')),
    })`);
    assert.equal(doctorInit.overall, 'error', 'Doctor shows error overall when Layer 2 fails');
    assert.equal(doctorInit.ariaLabel, '服务状态', 'Settings top bar uses canonical 服务状态 aria-label');
    assert.equal(doctorInit.title, '服务状态', 'Settings top bar title uses canonical 服务状态');
    assert.equal(doctorInit.recheckLabel, '刷新', 'Settings top bar refresh button uses canonical 刷新');
    assert.equal(doctorInit.evictLabel, '清理失效的浏览器连接', 'Evict stale browser fix uses canonical label');
    assert.deepEqual(doctorInit.layerIds, ['extension_pipe', 'extension_connection'], 'Doctor shows only problematic layers by default');
    assert.equal(doctorInit.postFixesBeforeClick, 0, 'Initial Doctor load is strictly read-only');
    assert.equal(doctorInit.hasAskDshPipe, true, 'Layer 2 exposes copyable Ask DSH prompt');

    // Expanding all layers reveals healthy layers too; toggling again returns to issues only
    await evalJs("document.querySelector('[data-dshcw-doctor-toggle]').click()");
    await waitFor("document.querySelectorAll('[data-dshcw-doctor-layer]').length === 4");
    assert.deepEqual(
      await evalJs("[...document.querySelectorAll('[data-dshcw-doctor-layer] .dshcw-doctor-name')].map(n => n.textContent)"),
      ['1. 桌面服务与权限', '2. 扩展本地连接', '3. 浏览器扩展连接', '4. 标签页状态'],
      'All 4 settings service-status layers use canonical names',
    );
    await evalJs("document.querySelector('[data-dshcw-doctor-toggle]').click()");
    await waitFor("document.querySelectorAll('[data-dshcw-doctor-layer]').length === 2");

    // Copy Ask DSH prompt
    await evalJs("document.querySelector('[data-dshcw-doctor-ask-dsh=\"extension_pipe\"]').click()");
    await waitFor("window.__copiedTexts.length >= 1");
    assert.match(await evalJs("window.__copiedTexts.at(-1)"), /DACL|管道|Native Messaging/i, 'Copied Ask DSH prompt targets pipe diagnosis');

    // Recheck triggers GET ?fresh=1
    await evalJs("document.querySelector('[data-dshcw-doctor-recheck]').click()");
    await waitFor("window.__apiCalls.some(c => c.url === '/dsh-control-windows/api/doctor?fresh=1' && c.method === 'GET' && c.headers['x-dshcw-request'] === '1')");

    // A successful fix keeps the open details populated with the four healthy checks.
    await evalJs("document.querySelector('[data-dshcw-doctor-fix=\"fix_native_host\"]').click()");
    await waitFor("document.querySelector('[data-dshcw-doctor]')?.dataset.dshcwDoctor === 'ok' && document.querySelectorAll('[data-dshcw-doctor-layer]').length === 4");
    const fixCall = await evalJs("window.__apiCalls.find(c => c.url === '/dsh-control-windows/api/doctor' && c.method === 'POST')");
    assert.deepEqual(fixCall.body, { op: 'fix', action: 'fix_native_host', layer: 2 });
    assert.equal(await evalJs("document.querySelector('[data-dshcw-doctor-close]')?.textContent"), '收起详情', 'Expanded healthy settings bar uses canonical 收起详情');
    // Collapse keeps the connection check reachable
    await evalJs("document.querySelector('[data-dshcw-doctor-close]').click()");
    await waitFor("!document.querySelector('[data-dshcw-doctor]') && !!document.querySelector('[data-dshcw-check-bar] [data-dshcw-doctor-recheck]')");
    const collapsedBar = await evalJs(`({
      ariaLabel: document.querySelector('[data-dshcw-check-bar]')?.getAttribute('aria-label'),
      title: document.querySelector('[data-dshcw-check-bar] .dshcw-region-title')?.textContent,
      detailsBtn: document.querySelector('[data-dshcw-check-bar] [data-dshcw-check-details]')?.textContent,
      refreshBtn: document.querySelector('[data-dshcw-check-bar] [data-dshcw-doctor-recheck]')?.textContent,
    })`);
    assert.deepEqual(collapsedBar, { ariaLabel: '服务状态', title: '服务状态', detailsBtn: '展开详情', refreshBtn: '刷新' });

    // =========================================================================
    // Suite 6: Learned dual-tab GUI workbench (steps/stability/drift/valuesRef/import/recipes/notes)
    // =========================================================================
    assert.equal(await evalJs("document.querySelector('[data-dshcw-learned-view]')?.textContent"), '查看经验与工作流', 'Learned entry button uses canonical 查看经验与工作流');
    await evalJs("document.querySelector('[data-dshcw-learned-view]').click()");
    await waitFor("document.querySelector('[data-dshcw-workflow=\"submit-expense\"]') && document.querySelector('[data-dshcw-recipe=\"github-issues\"]')");

    // Expand steps + stability badges + pending drift -> apply repin
    await evalJs("document.querySelector('[data-dshcw-workflow-steps=\"submit-expense\"]').click()");
    await waitFor("document.querySelectorAll('[data-dshcw-step-stability]').length === 3 && document.querySelector('[data-dshcw-workflow-repin=\"dr-1\"]')");
    await evalJs("document.querySelector('[data-dshcw-workflow-repin=\"dr-1\"]').click()");
    await waitFor("window.__apiCalls.some(c => c.url.includes('/api/workflows') && c.body?.op === 'workflow-repin' && c.body?.action === 'apply')");

    // Export portable bundle
    await evalJs("document.querySelector('[data-dshcw-workflow-export=\"submit-expense\"]').click()");
    await waitFor("window.__apiCalls.some(c => c.url.includes('/api/workflows?op=export')) && window.__downloads.length >= 1");

    // Run workflow dialog: mint zero-plaintext valuesRef (must omit sensitive param & never echo plaintext!)
    await evalJs("document.querySelector('[data-dshcw-workflow-run=\"submit-expense\"]').click()");
    await waitFor("document.querySelector('[data-dshcw-wf-run-dialog=\"submit-expense\"]') && document.querySelector('[data-dshcw-wf-param=\"orderCode\"]')");
    assert.equal(await evalJs("Boolean(document.querySelector('[data-dshcw-wf-param-sensitive=\"otpCode\"]'))"), true, 'Sensitive parameter displays manual-entry notice');
    assert.equal(await evalJs("Boolean(document.querySelector('[data-dshcw-wf-param=\"otpCode\"]'))"), false, 'Sensitive parameter renders no text input');
    await evalJs(`
      (() => {
        const inp = document.querySelector('[data-dshcw-wf-param="orderCode"]');
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(inp, 'SECRET_PLAIN_ORDER_8899');
        inp.dispatchEvent(new Event('input', { bubbles: true }));
      })();
    `);
    await evalJs("document.querySelector('[data-dshcw-wf-mint]').click()");
    await waitFor("document.querySelector('[data-dshcw-wf-issued=\"wval_77aabbcc\"]')");
    const mintedPrompt = await evalJs("document.querySelector('[data-dshcw-wf-trigger-prompt]').textContent");
    assert.match(mintedPrompt, /valuesRef=wval_77aabbcc/, 'Trigger prompt carries valuesRef token');
    assert.doesNotMatch(mintedPrompt, /SECRET_PLAIN_ORDER_8899/, 'Trigger prompt contains ZERO plaintext parameter values');
    const mintCall = await evalJs("window.__apiCalls.find(c => c.url.includes('/api/workflows') && c.body?.op === 'workflow-values-ref')");
    assert.equal(mintCall.body.values.orderCode, 'SECRET_PLAIN_ORDER_8899');
    assert.equal('otpCode' in mintCall.body.values, false, 'Sensitive parameter never sent to workflow-values-ref');
    await evalJs("document.querySelector('[data-dshcw-wf-run-dialog] > .dshcw-dialog-actions button').click()");
    await waitFor("!document.querySelector('[data-dshcw-wf-run-dialog]')");

    // Import workflow dialog: preview -> commit
    await evalJs("document.querySelector('[data-dshcw-wf-import]').click()");
    await waitFor("document.querySelector('[data-dshcw-wf-import-dialog]')");
    await evalJs(`
      (() => {
        const ta = document.querySelector('[data-dshcw-wf-import-json]');
        Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(ta, JSON.stringify({ title: 'Chrome Flow', steps: [{ type: 'navigate', url: 'https://portal.example.com' }] }));
        ta.dispatchEvent(new Event('input', { bubbles: true }));
      })();
    `);
    await evalJs("document.querySelector('[data-dshcw-wf-import-preview]').click()");
    await waitFor("document.querySelector('[data-dshcw-wf-import-summary]')");
    const summaryTxt = await evalJs("document.querySelector('[data-dshcw-wf-import-summary]').textContent");
    assert.match(summaryTxt, /portal\.example\.com/, 'Import preview displays target origins');
    await evalJs("document.querySelector('[data-dshcw-wf-import-commit]').click()");
    await waitFor("!document.querySelector('[data-dshcw-wf-import-dialog]') && window.__apiCalls.some(c => c.body?.op === 'import-commit' && c.body?.previewToken === 'ptok_9988')");

    // Site recipes: check setup (dry-run), eject -> reset
    assert.equal(await evalJs("document.querySelector('[data-dshcw-recipe-dryrun=\"github-issues\"]')?.textContent"), '检查配置', 'Recipe check button uses canonical 检查配置');
    await evalJs("document.querySelector('[data-dshcw-recipe-dryrun=\"github-issues\"]').click()");
    await waitFor("document.querySelector('[data-dshcw-recipe-status=\"github-issues\"]')");
    assert.equal(await evalJs("document.querySelector('[data-dshcw-recipe-status=\"github-issues\"]')?.textContent"), '配置检查通过 · 2 步 · 1 个地址');
    await evalJs("document.querySelector('[data-dshcw-recipe-eject=\"github-issues\"]').click()");
    await waitFor("document.querySelector('[data-dshcw-recipe-reset=\"github-issues\"]')");
    await evalJs("document.querySelector('[data-dshcw-recipe-reset=\"github-issues\"]').click()");
    await waitFor("document.querySelector('[data-dshcw-recipe-eject=\"github-issues\"]')");

    // Switch to Notes tab: verify attribution stats, edit-note, create-note
    await evalJs("document.querySelector('[data-dshcw-learned-tab=\"notes\"]').click()");
    await waitFor("!document.querySelector('[data-dshcw-learned-panel=\"notes\"]').hidden");
    assert.match(await evalJs("document.querySelector('[data-dshcw-app-stats=\"web:erp.example.com\"]').textContent"), /提供参考 5 次，其中 4 次操作完成/, 'Notes tab displays canonical app-level attribution stats');

    await evalJs("document.querySelector('[data-dshcw-note-edit=\"n-1\"]').click()");
    await waitFor("document.querySelector('[data-dshcw-note-edit-text=\"n-1\"]')");
    await evalJs(`
      (() => {
        const inp = document.querySelector('[data-dshcw-note-edit-text="n-1"]');
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(inp, 'Updated ERP tip');
        inp.dispatchEvent(new Event('input', { bubbles: true }));
      })();
    `);
    await evalJs("document.querySelector('[data-dshcw-note-edit-save=\"n-1\"]').click()");
    await waitFor("window.__apiCalls.some(c => c.url.includes('/api/experience') && c.body?.op === 'edit-note' && c.body?.text === 'Updated ERP tip') && !document.querySelector('[data-dshcw-note-edit-text=\"n-1\"]') && !document.querySelector('[data-dshcw-note-create-open]')?.disabled");

    await evalJs("document.querySelector('[data-dshcw-note-create-open]').click()");
    await waitFor("document.querySelector('[data-dshcw-note-new-key]')");
    await evalJs(`
      (() => {
        const setVal = (sel, v) => {
          const el = document.querySelector(sel);
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v);
          el.dispatchEvent(new Event('input', { bubbles: true }));
        };
        setVal('[data-dshcw-note-new-key]', 'win:notepad');
        setVal('[data-dshcw-note-new-label]', 'Notepad');
        setVal('[data-dshcw-note-new-text]', 'Press Ctrl+S before closing');
      })();
    `);
    await evalJs("document.querySelector('[data-dshcw-note-create-save]').click()");
    await waitFor("window.__apiCalls.some(c => c.url.includes('/api/experience') && c.body?.op === 'create-note' && c.body?.key === 'win:notepad')");

    // =========================================================================
    // Suite 3: Global HandoffDock Portal + TaskCard synchronized handoff card + 4 buttons + manual resume
    // =========================================================================
    await evalJs(`
      (() => {
        const activeRec = {
          handoffId: 'hf-pay-1',
          state: 'awaiting_human',
          privacyCurtain: true,
          outcomeState: 'not_dispatched',
          riskLevel: 'high',
          allowApproveOnce: true,
          suspendMode: 'in_turn_wait',
          revision: 5,
          sessionId: 'sess-1',
          where: { domain: 'pay.example.com', title: 'Checkout', browserApp: 'Edge' },
          whatToDo: {
            headline: 'Confirm bank wire transfer',
            instruction: 'Review amount and authorize transfer',
            riskHighlights: {
              targetControl: 'Confirm Wire Button',
              destination: 'https://pay.example.com/wire',
              outboundSummary: ['Recipient: Acme Corp', 'Amount: CNY 12,000'],
              irreversibleConsequence: 'Funds transfer cannot be undone',
            },
          },
        };
        window.__handoffSnapshot = { ok: true, state: 'awaiting_human', privacyCurtain: true, active: activeRec, current: activeRec, bySession: {}, revision: 5 };
        window.__dshcwTestHooks.handoffClientStore.applySnapshot(window.__handoffSnapshot);

        const TaskCard = window.slotsMap.get('conversation.chat.node:dshcw-tasks').component;
        const SeriesRow = window.slotsMap.get('conversation.chat.node:dshcw-series').component;
        const DshcwCmd = window.slotsMap.get('conversation.chat.commandview:dshcw').component;
        const ChatControls = window.slotsMap.get('conversation.input.left:dshcw-session-tools').component;
        window.__components = { TaskCard, SeriesRow, DshcwCmd, ChatControls };

        const taskNode = {
          visibility: 'visible',
          data: {
            sessionId: 'sess-1',
            ended: false,
            calls: [{ id: 'c1', name: 'mcp__dshcw__dsh_control_windows_click', args: { plan: ['Open checkout', 'Confirm transfer'], task: 2 }, seq: 1, status: 'working' }],
          },
        };
        window.extraRoot.render(window.__React.createElement(TaskCard, { node: taskNode, t: window.tZh }));
      })();
    `);
    await waitFor("document.querySelector('#dshcw-handoff-dock-root [data-dshcw-handoff-dock]') && document.querySelector('[data-dshcw-tasks] [data-dshcw-handoff=\"hf-pay-1\"]')");
    const handoffDom = await evalJs(`({
      dockPresent: Boolean(document.querySelector('#dshcw-handoff-dock-root [data-dshcw-handoff="hf-pay-1"]')),
      privacy: document.querySelector('#dshcw-handoff-dock-root [data-dshcw-handoff-privacy]').getAttribute('data-dshcw-handoff-privacy'),
      outcome: document.querySelector('#dshcw-handoff-dock-root [data-dshcw-handoff-outcome]').getAttribute('data-dshcw-handoff-outcome'),
      hasRiskBox: Boolean(document.querySelector('#dshcw-handoff-dock-root [data-dshcw-handoff-risk]')),
      hasApproveOnce: Boolean(document.querySelector('#dshcw-handoff-dock-root [data-dshcw-handoff-action="approve_once"]')),
    })`);
    assert.equal(handoffDom.dockPresent, true, 'HandoffDock auto-mounts into #dshcw-handoff-dock-root when shell.overlay is not rendered');
    assert.equal(handoffDom.privacy, 'on', 'Privacy curtain badge visible');
    assert.equal(handoffDom.outcome, 'not_dispatched', 'Not-dispatched state rendered distinctly');
    assert.equal(handoffDom.hasRiskBox, true, 'High-risk highlight box rendered');
    assert.equal(handoffDom.hasApproveOnce, true, 'Class B approve_once button rendered');

    // Verify focus -> approve_once -> complete (with manual resume prompt) -> stop
    await evalJs("document.querySelector('#dshcw-handoff-dock-root [data-dshcw-handoff-action=\"focus\"]').click()");
    await waitFor("window.__apiCalls.some(c => c.url === '/dsh-control-windows/api/handoff' && c.body?.op === 'focus' && c.body?.handoffId === 'hf-pay-1')");

    await evalJs("document.querySelector('#dshcw-handoff-dock-root [data-dshcw-handoff-action=\"approve_once\"]').click()");
    await waitFor("window.__apiCalls.some(c => c.url === '/dsh-control-windows/api/handoff' && c.body?.op === 'approve_once' && c.body?.handoffId === 'hf-pay-1')");

    // Re-push active handoff to verify complete + manual resume prompt copy
    await evalJs(`
      (() => {
        const rec2 = { handoffId: 'hf-pay-2', state: 'awaiting_human', privacyCurtain: true, outcomeState: 'not_dispatched', riskLevel: 'high', revision: 6, sessionId: 'sess-1', where: { domain: 'pay.example.com' }, whatToDo: { headline: 'Sign in', instruction: 'Finish 2FA' } };
        window.__handoffSnapshot = { ok: true, state: 'awaiting_human', privacyCurtain: true, active: rec2, current: rec2, bySession: {}, revision: 6 };
        window.__dshcwTestHooks.handoffClientStore.applySnapshot(window.__handoffSnapshot);
      })();
    `);
    await waitFor("document.querySelector('#dshcw-handoff-dock-root [data-dshcw-handoff=\"hf-pay-2\"]')");
    await evalJs("window.__nextCompleteManualResume = true; document.querySelector('#dshcw-handoff-dock-root [data-dshcw-handoff-action=\"complete\"]').click()");
    await waitFor("document.querySelector('#dshcw-handoff-dock-root [data-dshcw-handoff-manual-resume]')");
    await evalJs("document.querySelector('#dshcw-handoff-dock-root [data-dshcw-handoff-copy-resume]').click()");
    await waitFor("window.__copiedTexts.some(x => x.includes('Resume and inspect'))");

    // Verify dispatched_unverified + turn_ended_manual_resume + stop action
    await evalJs(`
      (() => {
        const dispRec = {
          handoffId: 'hf-disp-2',
          state: 'awaiting_human',
          privacyCurtain: true,
          outcomeState: 'dispatched_unverified',
          riskLevel: 'medium',
          allowApproveOnce: false,
          suspendMode: 'turn_ended_manual_resume',
          revision: 7,
          sessionId: 'sess-1',
          where: { domain: 'mail.example.com' },
          whatToDo: { headline: 'Verify message status', instruction: 'Check Sent folder' },
        };
        window.__dshcwTestHooks.handoffClientStore.applySnapshot({ state: 'awaiting_human', privacyCurtain: true, active: dispRec, current: dispRec, revision: 7 });
      })();
    `);
    await waitFor("document.querySelector('#dshcw-handoff-dock-root [data-dshcw-handoff-outcome=\"dispatched_unverified\"]') && document.querySelector('#dshcw-handoff-dock-root [data-dshcw-handoff-manual-resume]')");
    await evalJs("document.querySelector('#dshcw-handoff-dock-root [data-dshcw-handoff-action=\"stop\"]').click()");
    await waitFor("window.__apiCalls.some(c => c.url === '/dsh-control-windows/api/handoff' && c.body?.op === 'stop' && c.body?.handoffId === 'hf-disp-2')");

    // Verify shell.overlay deduplication when host actually renders shell.overlay
    await evalJs(`
      (() => {
        const rec = { handoffId: 'hf-dedup-3', state: 'paused_by_user', privacyCurtain: true, outcomeState: 'not_dispatched', revision: 8, where: { domain: 'a.example.com' }, whatToDo: { headline: 'Paused', instruction: 'Resume' } };
        window.__dshcwTestHooks.handoffClientStore.applySnapshot({ state: 'paused_by_user', privacyCurtain: true, active: rec, current: rec, revision: 8 });
        const OverlaySlot = window.slotsMap.get('shell.overlay:dshcw-handoff-dock').component;
        window.extraRoot.render(window.__React.createElement(OverlaySlot, { t: window.tZh }));
      })();
    `);
    await waitFor("document.querySelectorAll('[data-dshcw-handoff-dock]').length === 1 && !document.querySelector('#dshcw-handoff-dock-root [data-dshcw-handoff-dock]')");

    // =========================================================================
    // Suite 4: DshcwCommandRow multi-mode rendering & <!--dshcw-cmd:v1:...--> stripping + dual-read regression
    // =========================================================================
    await evalJs(`
      (() => {
        const DshcwCmd = window.__components.DshcwCmd;
        const doctorBlock = '<!--dshcw-cmd:v1:' + JSON.stringify({ cmd: 'doctor', overall: 'warn', layers: window.__doctorState.layers, fixActions: [] }) + '-->';
        const pauseBlock = '<!--dshcw-cmd:v1:' + JSON.stringify({ cmd: 'pause', state: 'paused_by_user', handoffId: 'hf-dedup-3' }) + '-->';
        const wfs = Array.from({ length: 10 }, (_, i) => ({ name: 'wf-' + (i + 1), origin: 'https://s' + i + '.example.com', stepCount: 3 }));
        const wfBlock = '<!--dshcw-cmd:v1:' + JSON.stringify({ cmd: 'workflows', count: 10, workflows: wfs }) + '-->';
        const wrap = (id, text, t) => window.__React.createElement('div', { id },
          window.__React.createElement(DshcwCmd, { node: { outcome: { kind: 'success', text } }, t }),
        );
        window.extraRoot.render(window.__React.createElement('div', { id: 'cmd-suite' },
          window.__React.createElement(DshcwCmd, { node: { outcome: { kind: 'success', text: '连接诊断：WARN\\n' + doctorBlock } }, t: window.tZh }),
          window.__React.createElement(DshcwCmd, { node: { outcome: { kind: 'success', text: '已暂停操控\\n' + pauseBlock } }, t: window.tZh }),
          window.__React.createElement(DshcwCmd, { node: { outcome: { kind: 'success', text: '已保存工作流（10 个）\\n' + wfBlock } }, t: window.tZh }),
          // Legacy protocol fixtures (must remain readable)
          wrap('cmd-legacy-en-plain-zh', 'Desktop Computer Use: ON, Browser Use: ON', window.tZh),
          wrap('cmd-legacy-en-paused-zh', 'Session capabilities — Desktop Computer Use: OFF, Browser Use: ON. Per-chat switches are off in settings, so this chat follows the settings.', window.tZh),
          wrap('cmd-legacy-en-paused-en', 'Session capabilities — Desktop Computer Use: OFF, Browser Use: ON. Per-chat switches are off in settings, so this chat follows the settings.', window.tEn),
          wrap('cmd-legacy-zh-paused-zh', '本对话：桌面操控 关 · 浏览器操控 开。设置里没打开“对话开关”，本对话按设置执行', window.tZh),
          wrap('cmd-legacy-zh-paused-en', '本对话：桌面操控 关 · 浏览器操控 开。设置里没打开“对话开关”，本对话按设置执行', window.tEn),
          // New canonical status format fixtures
          wrap('cmd-new-en-plain-zh', 'Session capabilities — Desktop control: OFF, Browser control: ON.', window.tZh),
          wrap('cmd-new-en-plain-en', 'Session capabilities — Desktop control: OFF, Browser control: ON.', window.tEn),
          wrap('cmd-new-en-paused-zh', 'Session capabilities — Desktop control: ON, Browser control: OFF (disabled globally). This chat uses the global settings.', window.tZh),
          wrap('cmd-new-en-paused-en', 'Session capabilities — Desktop control: ON, Browser control: OFF (disabled globally). This chat uses the global settings.', window.tEn),
          wrap('cmd-new-zh-paused-zh', '本对话：桌面操控 开（DSH 官方） · 浏览器操控 关。本对话沿用全局设置', window.tZh),
          wrap('cmd-new-zh-paused-en', '本对话：桌面操控 开（DSH 官方） · 浏览器操控 关。本对话沿用全局设置', window.tEn),
        ));
      })();
    `);
    await waitFor("document.querySelector('[data-dshcw-cmd-kind=\"doctor\"]') && document.querySelector('[data-dshcw-cmd-kind=\"workflows\"]')");
    const cmdCheck = await evalJs(`({
      rawCommentLeaked: document.getElementById('cmd-suite').textContent.includes('<!--dshcw-cmd'),
      doctorAriaLabel: document.querySelector('[data-dshcw-cmd-kind="doctor"] [data-dshcw-doctor]')?.getAttribute('aria-label'),
      doctorTitle: document.querySelector('[data-dshcw-cmd-kind="doctor"] .dshcw-region-title')?.textContent,
      doctorRecheck: document.querySelector('[data-dshcw-cmd-kind="doctor"] [data-dshcw-doctor-recheck]')?.textContent,
      doctorLayers: document.querySelectorAll('[data-dshcw-cmd-kind="doctor"] [data-dshcw-doctor-layer]').length,
      wfCount: document.querySelectorAll('[data-dshcw-cmd-workflow]').length,
      moreHint: document.querySelector('[data-dshcw-cmd-kind="workflows"]').textContent.includes('2'),
      legacyEnPlainZh: document.querySelector('#cmd-legacy-en-plain-zh .dshcw-command-text')?.textContent,
      legacyEnPausedZh: document.querySelector('#cmd-legacy-en-paused-zh .dshcw-command-text')?.textContent,
      legacyEnPausedEn: document.querySelector('#cmd-legacy-en-paused-en .dshcw-command-text')?.textContent,
      legacyZhPausedZh: document.querySelector('#cmd-legacy-zh-paused-zh .dshcw-command-text')?.textContent,
      legacyZhPausedEn: document.querySelector('#cmd-legacy-zh-paused-en .dshcw-command-text')?.textContent,
      newEnPlainZh: document.querySelector('#cmd-new-en-plain-zh .dshcw-command-text')?.textContent,
      newEnPlainEn: document.querySelector('#cmd-new-en-plain-en .dshcw-command-text')?.textContent,
      newEnPausedZh: document.querySelector('#cmd-new-en-paused-zh .dshcw-command-text')?.textContent,
      newEnPausedEn: document.querySelector('#cmd-new-en-paused-en .dshcw-command-text')?.textContent,
      newZhPausedZh: document.querySelector('#cmd-new-zh-paused-zh .dshcw-command-text')?.textContent,
      newZhPausedEn: document.querySelector('#cmd-new-zh-paused-en .dshcw-command-text')?.textContent,
    })`);
    assert.equal(cmdCheck.rawCommentLeaked, false, 'HTML comment tail <!--dshcw-cmd:v1:...--> is stripped from rendered text');
    assert.equal(cmdCheck.doctorAriaLabel, '连接诊断', 'Non-settings inline DoctorPanel uses canonical 连接诊断 aria-label');
    assert.equal(cmdCheck.doctorTitle, '连接诊断', 'Non-settings inline DoctorPanel uses canonical 连接诊断 title');
    assert.equal(cmdCheck.doctorRecheck, '重新检查', 'Non-settings inline DoctorPanel uses canonical 重新检查 button');
    assert.equal(cmdCheck.doctorLayers, 4, 'DshcwCommandRow renders 4-layer Doctor card');
    assert.equal(cmdCheck.wfCount, 8, 'DshcwCommandRow caps inline workflows list to 8 items');
    assert.equal(cmdCheck.moreHint, true, 'DshcwCommandRow notes remaining hidden workflows');
    // Dual-read verification: legacy fixtures render in both ZH and EN with canonical output
    assert.equal(cmdCheck.legacyEnPlainZh, '桌面操控 开 · 浏览器操控 开', 'Legacy plain EN /dshcw status row renders cleanly in ZH');
    assert.equal(cmdCheck.legacyEnPausedZh, '桌面操控 关 · 浏览器操控 开 · 本对话沿用全局设置', 'Legacy paused EN row renders canonical paused label in ZH');
    assert.equal(cmdCheck.legacyEnPausedEn, 'Desktop control off · Browser control on · This chat uses the global settings', 'Legacy paused EN row renders canonical paused label in EN');
    assert.equal(cmdCheck.legacyZhPausedZh, '桌面操控 关 · 浏览器操控 开 · 本对话沿用全局设置', 'Legacy paused ZH row renders canonical paused label in ZH');
    assert.equal(cmdCheck.legacyZhPausedEn, 'Desktop control off · Browser control on · This chat uses the global settings', 'Legacy paused ZH row renders canonical paused label in EN');
    // Dual-read verification: new canonical fixtures render in both ZH and EN
    assert.equal(cmdCheck.newEnPlainZh, '桌面操控 关 · 浏览器操控 开', 'New canonical EN row renders cleanly in ZH');
    assert.equal(cmdCheck.newEnPlainEn, 'Desktop control off · Browser control on', 'New canonical EN row renders cleanly in EN');
    assert.equal(cmdCheck.newEnPausedZh, '桌面操控 开 · 浏览器操控 关（设置中已关闭） · 本对话沿用全局设置', 'New canonical paused EN row renders cleanly in ZH');
    assert.equal(cmdCheck.newEnPausedEn, 'Desktop control on · Browser control off (off in settings) · This chat uses the global settings', 'New canonical paused EN row renders cleanly in EN');
    assert.equal(cmdCheck.newZhPausedZh, '桌面操控 开（DSH 官方） · 浏览器操控 关 · 本对话沿用全局设置', 'New canonical paused ZH row renders cleanly in ZH');
    assert.equal(cmdCheck.newZhPausedEn, 'Desktop control on (DSH Official) · Browser control off · This chat uses the global settings', 'New canonical paused ZH row renders cleanly in EN');

    // =========================================================================
    // Suite 5: ComposerToggle breathing dot, local visibility and workflows
    // =========================================================================
    await evalJs(`
      (() => {
        const ChatControls = window.__components.ChatControls;
        window.extraRoot.render(window.__React.createElement(ChatControls, { sessionId: 'sess-1', t: window.tZh }));
      })();
    `);
    await waitFor("document.querySelector('[data-dshcw-composer-dot=\"handoff\"]')");
    const composerPre = await evalJs(`({
      firstBtnIsToggle: document.querySelector('[data-dshcw-composer] button')?.hasAttribute('data-dshcw-composer-toggle'),
      labelText: document.querySelector('.dshcw-composer-label')?.textContent,
    })`);
    assert.equal(composerPre.firstBtnIsToggle, true, 'ComposerToggle keeps toggle button first');
    assert.equal(composerPre.labelText, 'DshControlWindows', 'Use a short label for the default pair');
    assert.equal(await evalJs("document.querySelector('[data-dshcw-composer-toggle]').getAttribute('aria-label')"), 'dsh-control-windows · 桌面与浏览器 · 等待接管');

    await evalJs("document.querySelector('[data-dshcw-composer-toggle]').click()");
    await waitFor("document.querySelectorAll('[data-dshcw-composer-action]').length === 2");
    const menuActions = await evalJs("Array.from(document.querySelectorAll('[data-dshcw-composer-action]')).map(b => [b.getAttribute('data-dshcw-composer-action'), b.textContent])");
    assert.deepEqual(menuActions.map((x) => x[0]), ['workflows','hide']);
    await evalJs("document.querySelector('[data-dshcw-composer-action=hide]').click()");
    await waitFor("document.querySelector('[data-dshcw-hide-composer-dialog]')?.open");
    await evalJs("document.querySelector('[data-dshcw-hide-composer-dialog] [data-dshcw-dialog-confirm]').click()");
    await waitFor("!document.querySelector('[data-dshcw-composer-toggle]')");
    assert.equal(await evalJs("localStorage.getItem('dshcw.hideComposerButton.v1')"), '1');
    await evalJs("localStorage.removeItem('dshcw.hideComposerButton.v1');window.dispatchEvent(new StorageEvent('storage',{key:'dshcw.hideComposerButton.v1'}))");
    await waitFor("document.querySelector('[data-dshcw-composer-toggle]')");
    await evalJs("document.querySelector('[data-dshcw-composer-toggle]').click()");
    await waitFor("document.querySelector('[data-dshcw-composer-action=workflows]')");

    // Clear handoff state and verify workflows quick-pick dialog
    await evalJs("window.__dshcwTestHooks.handoffClientStore.resetForTest({});");
    await evalJs("document.querySelector('[data-dshcw-composer-action=\"workflows\"]').click()");
    await waitFor("document.querySelector('[data-dshcw-composer-workflows-dialog]')");

    // Verify ComposerToggle honors backend remembered last choice even when DSH projection has no own override
    await evalJs(`
      (() => {
        window.__sessionToolsMock = {
          'sess-rem-off': {
            computerUse: false, browser: false, globalComputerUse: true, globalBrowser: true,
            overrideComputerUse: null, overrideBrowser: null, overrideDesktopEngine: null, overrideControlEnabled: null,
            defaultComputerUse: false, defaultBrowser: true, defaultDesktopEngine: 'dshcw', defaultControlEnabled: false,
            enabled: false, savedDshcwDesktop: false, savedDshcwBrowser: true, desktopEngine: 'dshcw', effectiveDesktopEngine: 'none',
            officialCuaAvailable: true, dshcwDesktop: false, officialDesktop: false,
          },
          'sess-rem-browser': {
            computerUse: false, browser: true, globalComputerUse: true, globalBrowser: true,
            overrideComputerUse: null, overrideBrowser: null, overrideDesktopEngine: null, overrideControlEnabled: null,
            defaultComputerUse: false, defaultBrowser: true, defaultDesktopEngine: 'dshcw', defaultControlEnabled: true,
            enabled: true, savedDshcwDesktop: false, savedDshcwBrowser: true, desktopEngine: 'dshcw', effectiveDesktopEngine: 'none',
            officialCuaAvailable: true, dshcwDesktop: false, officialDesktop: false,
          },
          'sess-rem-official': {
            computerUse: true, browser: false, globalComputerUse: true, globalBrowser: true,
            overrideComputerUse: null, overrideBrowser: null, overrideDesktopEngine: null, overrideControlEnabled: null,
            defaultComputerUse: true, defaultBrowser: true, defaultDesktopEngine: 'official', defaultControlEnabled: true,
            enabled: true, savedDshcwDesktop: true, savedDshcwBrowser: true, desktopEngine: 'official', effectiveDesktopEngine: 'official',
            officialCuaAvailable: true, dshcwDesktop: false, officialDesktop: true,
          },
        };
        const emptyProj = () => ({
          computerUse: true, browser: true, globalComputerUse: true, globalBrowser: true,
          overrideComputerUse: null, overrideBrowser: null, overrideDesktopEngine: null,
          enabled: true, savedDshcwDesktop: true, savedDshcwBrowser: true,
          desktopEngine: 'dshcw', effectiveDesktopEngine: 'dshcw', officialCuaAvailable: true, dshcwDesktop: true, officialDesktop: false,
        });
        const ChatControls = window.__components.ChatControls;
        window.extraRoot.render(window.__React.createElement(ChatControls, { sessionId: 'sess-rem-off', useProjection: emptyProj, t: window.tZh }));
      })();
    `);
    await waitFor("document.querySelector('.dshcw-composer-label')?.textContent === '操控已关闭'");
    await evalJs("document.querySelector('[data-dshcw-composer-toggle]').click()");
    await waitFor("document.querySelector('.dshcw-composer-off-note')?.textContent?.includes('dsh-control-windows · 仅浏览器')");
    await evalJs(`
      (() => {
        const emptyProj = () => ({
          computerUse: true, browser: true, globalComputerUse: true, globalBrowser: true,
          overrideComputerUse: null, overrideBrowser: null, overrideDesktopEngine: null,
          enabled: true, savedDshcwDesktop: true, savedDshcwBrowser: true,
          desktopEngine: 'dshcw', effectiveDesktopEngine: 'dshcw', officialCuaAvailable: true, dshcwDesktop: true, officialDesktop: false,
        });
        const ChatControls = window.__components.ChatControls;
        window.extraRoot.render(window.__React.createElement(ChatControls, { sessionId: 'sess-rem-browser', useProjection: emptyProj, t: window.tZh }));
      })();
    `);
    await waitFor("document.querySelector('.dshcw-composer-label')?.textContent === 'dsh-control-windows · 仅浏览器'");
    await evalJs(`
      (() => {
        const emptyProj = () => ({
          computerUse: true, browser: true, globalComputerUse: true, globalBrowser: true,
          overrideComputerUse: null, overrideBrowser: null, overrideDesktopEngine: null,
          enabled: true, savedDshcwDesktop: true, savedDshcwBrowser: true,
          desktopEngine: 'dshcw', effectiveDesktopEngine: 'dshcw', officialCuaAvailable: true, dshcwDesktop: true, officialDesktop: false,
        });
        const ChatControls = window.__components.ChatControls;
        window.extraRoot.render(window.__React.createElement(ChatControls, { sessionId: 'sess-rem-official', useProjection: emptyProj, t: window.tZh }));
      })();
    `);
    await waitFor("document.querySelector('.dshcw-composer-label')?.textContent === 'DSH 官方'");
    // R9 P1-5: slash command /dshcw {"controlEnabled":true} updating proj.overrideControlEnabled=true on remembered-OFF chat immediately flips pill ON!
    await evalJs(`
      (() => {
        const emptyProj = () => ({
          computerUse: true, browser: true, globalComputerUse: true, globalBrowser: true,
          overrideComputerUse: null, overrideBrowser: null, overrideDesktopEngine: null, overrideControlEnabled: null,
          enabled: true, savedDshcwDesktop: true, savedDshcwBrowser: true,
          desktopEngine: 'dshcw', effectiveDesktopEngine: 'dshcw', officialCuaAvailable: true, dshcwDesktop: true, officialDesktop: false,
        });
        const ChatControls = window.__components.ChatControls;
        window.extraRoot.render(window.__React.createElement(ChatControls, { sessionId: 'sess-rem-off', useProjection: emptyProj, t: window.tZh }));
      })();
    `);
    await waitFor("document.querySelector('.dshcw-composer-label')?.textContent === '操控已关闭'");
    await evalJs(`
      (() => {
        const enabledBySlashProj = () => ({
          computerUse: false, browser: true, globalComputerUse: true, globalBrowser: true,
          overrideComputerUse: null, overrideBrowser: null, overrideDesktopEngine: null, overrideControlEnabled: true,
          enabled: true, savedDshcwDesktop: true, savedDshcwBrowser: true,
          desktopEngine: 'dshcw', effectiveDesktopEngine: 'dshcw', officialCuaAvailable: true, dshcwDesktop: true, officialDesktop: false,
        });
        const ChatControls = window.__components.ChatControls;
        window.extraRoot.render(window.__React.createElement(ChatControls, { sessionId: 'sess-rem-off', useProjection: enabledBySlashProj, t: window.tZh }));
      })();
    `);
    await waitFor("document.querySelector('.dshcw-composer-label')?.textContent === 'dsh-control-windows · 仅浏览器'");
    // R9 P1-4: Under chatDefault='off', an older chat with partial override { computerUse: null, browser: false } still fetches defaultComputerUse=true and displays dsh-control-windows · 仅桌面!
    await evalJs(`
      (() => {
        window.__sessionToolsMock['sess-old-partial'] = {
          computerUse: true, browser: false, globalComputerUse: true, globalBrowser: true,
          overrideComputerUse: null, overrideBrowser: false, overrideDesktopEngine: null, overrideControlEnabled: null,
          defaultComputerUse: true, defaultBrowser: true, defaultDesktopEngine: 'dshcw', defaultControlEnabled: true,
          enabled: true, savedDshcwDesktop: true, savedDshcwBrowser: false, desktopEngine: 'dshcw', effectiveDesktopEngine: 'dshcw',
          officialCuaAvailable: false, dshcwDesktop: true, officialDesktop: false,
        };
        window.snapshot = { ...window.snapshot, revision: window.snapshot.revision + 1, value: { ...window.snapshot.value, chatDefault: 'off', chatDefaultSince: Date.now() } };
        for (const l of window.listeners) l(window.snapshot);
        const partialOldProj = () => ({
          computerUse: false, browser: false, globalComputerUse: true, globalBrowser: true,
          overrideComputerUse: null, overrideBrowser: false, overrideDesktopEngine: null, overrideControlEnabled: null,
          enabled: false, savedDshcwDesktop: false, savedDshcwBrowser: false,
          desktopEngine: 'dshcw', effectiveDesktopEngine: 'none', officialCuaAvailable: false, dshcwDesktop: false, officialDesktop: false,
        });
        const ChatControls = window.__components.ChatControls;
        window.extraRoot.render(window.__React.createElement(ChatControls, { sessionId: 'sess-old-partial', useProjection: partialOldProj, t: window.tZh }));
      })();
    `);
    await waitFor("document.querySelector('.dshcw-composer-label')?.textContent === 'dsh-control-windows · 仅桌面'");
    // Restore chatDefault='on' for subsequent suites
    await evalJs(`
      (() => {
        window.snapshot = { ...window.snapshot, revision: window.snapshot.revision + 1, value: { ...window.snapshot.value, chatDefault: 'on', chatDefaultSince: 0 } };
        for (const l of window.listeners) l(window.snapshot);
      })();
    `);

    // =========================================================================
    // Suite 7: SeriesRow offline HTML turn-report export button
    // =========================================================================
    await evalJs(`
      (() => {
        window.__openedFiles = [];
        const SeriesRow = window.__components.SeriesRow;
        const seriesNode = {
          id: 'turn-42',
          visibility: 'visible',
          data: {
            sessionId: 'sess-1',
            ended: true,
            reason: 'completed',
            calls: [
              { id: 'c1', name: 'mcp__dshcw__dsh_control_windows_snapshot', args: {}, seq: 1, status: 'completed', message: { role: 'tool', toolCallId: 'c1', content: [{ type: 'text', text: '{"ok":true}' }] } },
              { id: 'c2', name: 'mcp__dshcw__dsh_control_windows_click', args: { x: 10, y: 20 }, seq: 2, status: 'completed', message: { role: 'tool', toolCallId: 'c2', content: [{ type: 'text', text: '{"ok":true}' }] } },
            ],
          },
        };
        window.extraRoot.render(window.__React.createElement(SeriesRow, { node: seriesNode, t: window.tZh, openFile: p => window.__openedFiles.push(p) }));
      })();
    `);
    await waitFor("document.querySelector('[data-dshcw-turn-report=\"idle\"]')");
    assert.equal(await evalJs("document.querySelector('.dshcw-activity-state').textContent"), '已完成 · 2 步操作', 'SeriesRow summary state text preserved');
    assert.equal(await evalJs("document.querySelectorAll('[data-dshcw-series] li').length"), 2, 'SeriesRow <li> count strictly equals calls.length');
    assert.equal(await evalJs("document.querySelector('[data-dshcw-series]').open"), false, 'SeriesRow starts collapsed');
    await evalJs("document.querySelector('[data-dshcw-turn-report]').click()");
    await waitFor("document.querySelector('[data-dshcw-turn-report-status=\"saved\"]')");
    const reportBannerVisible = await evalJs("(() => { const b = document.querySelector('[data-dshcw-turn-report-status=\"saved\"]'); const d = document.querySelector('[data-dshcw-series]'); return Boolean(b && !d.open && !d.contains(b) && b.getBoundingClientRect().height > 0); })()");
    assert.equal(reportBannerVisible, true, 'Turn report saved banner must stay visible outside collapsed <details>');
    await evalJs("document.querySelector('[data-dshcw-turn-report-open]').click()");
    assert.equal(await evalJs("window.__openedFiles[0]"), 'C:/Users/me/Downloads/dsh-turn-report-20261212.html');

    // Also verify Save as Workflow on collapsed SeriesRow without Settings panel mounted
    await evalJs("window.root.render(null)");
    await waitFor("!document.querySelector('[data-dshcw-learned]')");
    await evalJs("document.querySelector('[data-dshcw-save-workflow]').click()");
    await waitFor("document.querySelector('[data-dshcw-save-workflow-status=\"saved\"]')");
    const wfBannerVisible = await evalJs("(() => { const b = document.querySelector('[data-dshcw-save-workflow-status=\"saved\"]'); const d = document.querySelector('[data-dshcw-series]'); return Boolean(b && !d.open && !d.contains(b) && b.getBoundingClientRect().height > 0); })()");
    assert.equal(wfBannerVisible, true, 'Workflow draft saved banner must stay visible outside collapsed <details>');
    await evalJs("document.querySelector('[data-dshcw-save-workflow-open]').click()");
    await waitFor("document.querySelector('[data-dshcw-turn-draft-dialog]') && !document.querySelector('[data-dshcw-turn-draft-promote]')?.disabled");
    await evalJs("document.querySelector('[data-dshcw-turn-draft-promote]').click()");
    await waitFor("document.querySelector('[data-dshcw-save-workflow-status=\"promoted\"]')");

    // =========================================================================
    // Suite 8: Optional DSH-better-sidebar adapter render & clean disposal
    // =========================================================================
    const sidebarInfo = await evalJs("({ count: window.sidebarTabs.length, id: window.sidebarTabs[0]?.id })");
    assert.equal(sidebarInfo.count, 1, 'betterSidebar registers dshcw-monitor tab when host supports it');
    assert.equal(sidebarInfo.id, 'dshcw-monitor');
    await evalJs("window.extraRoot.render(window.sidebarTabs[0].render())");
    await waitFor("document.querySelector('[data-dshcw-sidebar-pane]') && document.querySelector('[data-dshcw-sidebar-idle]')");
    await evalJs("for (const c of window.effects.splice(0)) c();");
    assert.equal(await evalJs("window.sidebarDisposed"), 1, 'betterSidebar disposer runs cleanly on unmount');

    console.log(JSON.stringify({
      passed: true,
      suites: [
        'settings-slim-and-6-sections',
        'doctor-4-layers',
        'handoff-dock-portal-and-taskcard',
        'dshcw-command-row',
        'composer-toggle-quick-menu',
        'learned-workbench-valuesRef-import-recipes-notes',
        'series-row-turn-report',
        'better-sidebar-optional-adapter',
      ],
    }));
    win.destroy();
    app.quit();
  }).catch((error) => {
    console.error(error);
    process.exit(1);
  });
}

try {
  const runnerPath = path.join(root, 'v7-workbench-electron.cjs');
  await writeFile(runnerPath, '(' + electronRunner.toString() + ')();\n', 'utf8');
  const env = {
    ...process.env,
    ELECTRON_NO_ATTACH_CONSOLE: '1',
    DSHCW_V7_TEST_ROOT: root,
    DSHCW_REPO_ROOT: REPO_ROOT,
    DSHCW_REACT_ENTRY: fileURLToPath(import.meta.resolve('react')),
    DSHCW_REACT_DOM_BASE: fileURLToPath(import.meta.resolve('react-dom')),
    DSHCW_REACT_DOM_CLIENT: fileURLToPath(import.meta.resolve('react-dom/client')),
  };
  delete env.ELECTRON_RUN_AS_NODE;
  const result = spawnSync(electron, [runnerPath], {
    env,
    encoding: 'utf8',
    windowsHide: true,
    timeout: 90000,
    maxBuffer: 2 * 1024 * 1024,
  });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr || result.stdout);
  const lastLine = result.stdout.trim().split(/\r?\n/).at(-1);
  const parsed = JSON.parse(lastLine);
  assert.equal(parsed.passed, true);
  console.log(lastLine);
} finally {
  await rm(root, { recursive: true, force: true }).catch(() => {});
}
