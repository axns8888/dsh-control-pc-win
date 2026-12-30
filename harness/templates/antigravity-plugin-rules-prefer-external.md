# Windows Computer Use (`dshcw`) — External Browser Priority (Active)

> **二开版说明（最新口径）**：本仓库为 `dsh-control-windows@0.1.0` 独立二开版本，适配器 `mcp-dsh-control-windows`、斜杠命令 `/dshcw`、环境变量 `DSHCW_*`、原生宿主 `com.dsh.control_windows*`；浏览器扩展标识 `lmggmipojkcogaflkojmpciaacecdkfh`（Chrome / Edge）与 `dsh-control-windows@local`（Firefox），**仅开发者模式本地加载，不上架商店**（扩展私钥保存在仓库外 `C:\Users\nikos\.dsh\dsh-control-windows-extension-private.pem`）。npm 可信发布为所有者 `axns8888`、仓库 `dsh-control-windows`、工作流 `release.yml`，一键脚本 `scripts/publish-npm.ps1`。下文若出现 `dsh-computer-use-win`、`0.7.3`、商店链接或 `computeruse.win`，均属上游基线历史资料，不代表二开版当前状态；当前权威口径见 [AGENTS.md](<D:\Coding\Axns6666\dsh-control-pc-win\AGENTS.md>)。


Managed by `dsh-control-windows` (`dshcw-settings web --harness antigravity` / `dshcw-install settings antigravity`).

## 1. Prefer User's External Local Browser (Edge / Chrome) via `dshcw`

- For live web browsing, interacting with web apps, inspecting local dev pages, filling forms, or working with already-signed-in websites (such as GitHub, Gmail, web consoles, store dashboards, or open browser tabs), **prefer the `dshcw` MCP server's connected external browser (`Edge` / `Chrome` browser extension channel) over Antigravity's built-in `browser` subagent**.
- **Fast start (avoid unnecessary round-trips)**:
  - When opening a known URL or starting a fresh web task, call `dsh_control_windows_set_value` directly with `{ elementId: "new-tab", value: "<url>", observeAfter: "outline" }` (skips `list_windows`, uses the connected external browser with sign-ins, and returns the page outline in one call).
  - Call `dsh_control_windows_list_windows` only when locating an existing open tab or desktop `nativeWindowHandle`.
  - Preload the few lazy `dshcw` schema JSON files you expect to need in parallel on the first turn (e.g., `set_value`, `click`, `batch`, `snapshot`) instead of pausing mid-task for single-schema reads.
  - Batch consecutive steps via `dsh_control_windows_batch` (trailing `wait` and `wait` + `expect` after navigation are supported cleanly). To read multiple same-origin items or emails from a list in ONE turn, use `dsh_control_windows_batch` with `collectObservations: "content"` (or `"outline"`).
- **Exceptions (do not force `dshcw`)**:
  1. The user explicitly asks for the built-in browser (e.g. `/browser` or "用内置浏览器").
  2. Pure static reading or web search that `search_web` handles directly without needing a live browser.
  3. `dshcw` is unavailable or `dsh_control_windows_list_windows` reports no connected browser (inform the user briefly or fall back cleanly).

## 2. Quick Settings Access

- Whenever the user asks to open or adjust Windows Computer Use settings (e.g. "打开电脑操控设置", "修改电脑操控设置", "关闭优先外部浏览器"), run `dshcw-install settings antigravity` (or `dshcw-settings web --harness antigravity`) to open the local settings UI in their browser.

## 3. Safety & Stop Boundaries

- Never bypass CAPTCHAs, anti-bot challenges, login gates, or payment walls.
- Ask before irreversible actions (sending messages, posting, purchasing, deleting, changing account settings) unless explicitly requested.
- On `USER_STOPPED` / `COMPUTER_USE_STOPPED_BY_USER`, stop immediately and do not auto-resume.
