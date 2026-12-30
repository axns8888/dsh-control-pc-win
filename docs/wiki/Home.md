# dsh-control-windows (`dsh-control-windows` `v0.7.3`)

> **二开版说明（最新口径）**：本仓库为 `dsh-control-windows@0.1.0` 独立二开版本，适配器 `mcp-dsh-control-windows`、斜杠命令 `/dshcw`、环境变量 `DSHCW_*`、原生宿主 `com.dsh.control_windows*`；浏览器扩展标识 `lmggmipojkcogaflkojmpciaacecdkfh`（Chrome / Edge）与 `dsh-control-windows@local`（Firefox），**仅开发者模式本地加载，不上架商店**（扩展私钥保存在仓库外 `C:\Users\nikos\.dsh\dsh-control-windows-extension-private.pem`）。npm 可信发布为所有者 `axns8888`、仓库 `dsh-control-windows`、工作流 `release.yml`，一键脚本 `scripts/publish-npm.ps1`。下文若出现 `dsh-computer-use-win`、`0.7.3`、商店链接或 `computeruse.win`，均属上游基线历史资料，不代表二开版当前状态；当前权威口径见 [AGENTS.md](<D:\Coding\Axns6666\dsh-control-pc-win\AGENTS.md>)。


This wiki documents `dsh-control-windows`, an open-source Windows desktop and browser MCP server for DeepSeek Harness (DSH) and multiple Windows AI clients (official website: [computeruse.win](https://computeruse.win/)). The runtime uses built-in Windows PowerShell 5.1 with no npm runtime dependencies.

- [Architecture](architecture.md): desktop UIA/MSAA, HDR DXGI FP16 tone mapping (`#235`/`#237`), Raw BGRA OCR, Edge/Chrome/Firefox Browser Connector `0.2.1`, cross-lane synergy, multi-harness isolation, and DSH `0.3.0-rc.3+` / `0.3.0-rc.5` engine mutual exclusion.
- [MCP tools](mcp-tools.md): published tool contracts, parameters, `expectEffect`, `batch` (`collectObservations`, `parallel`, `precondition`, `scopeEnvelope`), workflows, and site recipes (`tools/list` is authoritative).
- [App technology matrix](app-technology-matrix.md): UIA/MSAA/COM/Qt provider differences across Win11 apps, Office/WPS, Electron, and pure-bitmap VM/RDP windows (`grid: "coords"`).
- [Safety](safety.md): non-bypassable `hardGate`, password/OTP takeover, CaMeL taint, memory firewall, artifact/path fences, and standalone / DSH `0.3.0` boundaries.
- [Historical macOS notes](mac-codex-computer-use.md): upstream design background, not a description of DSH internals.

Related guides in `docs/`:

- [Settings and stopping](../computer-use-settings.md): Service status, Connection diagnostics, trusted build folders (`#240`/`#245`), `Ctrl+Shift+K` command palette, DSH `0.3.0-rc.3+` / `0.3.0-rc.5` per-chat **DshControlPcWin Plugin / DSH Official** choice (mutually exclusive—choose one per chat), progress overlay, and VMs.
- [Multi-harness setup](../multi-harness.md): configuring Antigravity, Cursor, OpenClaw, WorkBuddy, TRAE, and other Windows AI Harnesses with `dshcw-install` and `dshcw-settings web`.
- [Tool loading & context budget](../tool-context.md): All / Essentials / On demand / Custom tool-loading modes and runtime observation compaction.
- [Browser Connector privacy](../browser-extension-privacy.md) and [Changelog](../../CHANGELOG.md).

Prefer scoped `outline` / UIA queries or browser controls before taking screenshots. Confirm state changes with `observeAfter`, `expectEffect`, or `wait_for`. DSH MCP bridges that register resources can expose this wiki; check the active host profile rather than assuming every client reads resource content automatically.
