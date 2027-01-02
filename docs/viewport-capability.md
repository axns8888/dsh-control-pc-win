# Devflow 浏览器目标 CSS 视口能力（部署与验收）

> **二开版说明（最新口径）**：本仓库为 `dsh-control-windows@0.1.0` 独立二开版本，适配器 `mcp-dsh-control-windows`、斜杠命令 `/dshcw`、环境变量 `DSHCW_*`、原生宿主 `com.dsh.control_windows*`；浏览器扩展标识 `lmggmipojkcogaflkojmpciaacecdkfh`（Chrome / Edge）与 `dsh-control-windows@local`（Firefox），**仅开发者模式本地加载，不上架商店**（扩展私钥保存在仓库外用户目录 `~/.dsh/dsh-control-windows-extension-private.pem`）。npm 可信发布为所有者 `axns8888`、仓库 `dsh-control-windows`、工作流 `release.yml`，一键脚本 `scripts/publish-npm.ps1`。下文若出现 `dsh-computer-use-win`、`0.7.3`、商店链接或 `computeruse.win`，均属上游基线历史资料，不代表二开版当前状态；当前权威口径见 仓库根目录 AGENTS.md。


## 版本与兼容关系

- 上游基线：`dsh-computer-use-win@0.7.3`（发布提交 `a1d38b6`，与 DSH 0.3.0-rc.5 宿主桥接匹配）。
- 本修复包：`dsh-computer-use-win@0.7.3-viewport.1`，仅增加通用目标 CSS 视口能力，保留 0.7.3 的全部宿主适配文件。
- 改写分支：`D:\Coding\Axns6666\dsh-control-windows` 的 `tc-1.0`（工作区含 0.1.0 重写与原生视口修复，包名为 `dsh-control-windows`；该分支工具命名空间为 `dsh_control_windows_*`，需单独验收，不在本次已验证范围）。
- Devflow 接入：本仓库 `skills/dsh-browser-execution`、`skills/axns-devflow-ext-browser-control`、`skills/axns-devflow`、`skills/axns-devflow-ext-autopilot`、`devflow-client-tauri/src/views/BrowserSettingsView.vue`。通过 `node scripts/skills-local.cjs lock && node scripts/skills-local.cjs sync` 同步到 `C:\Users\nikos\.agents\skills`，再用符号链接映射到 `.dsh/skills`、`.codex/skills`（不得使用目录联接）。

## 接口契约（插件不读取 Devflow 配置）

`windows_computer_use_set_value` 新增可选 `viewport` 参数：

```json
{"elementId":"dsh:new-tab","value":"<已授权 URL>","viewport":{"width":1920,"height":1080,"mode":"isolated"}}
```

- `width` 320–7680、`height` 240–4320；`mode` 默认 `isolated`（新建独立原生窗口），`reuse_matching` 仅复用同会话实测完全一致的窗口。
- 返回值 `viewport` 含 `status`（`unspecified` / `applied_verified` / `mismatch` / `failed`）、`requested`、`created`、`actual`、`final`、`attempts`、`reason`、`devicePixelRatio`、`visualViewportScale`、`windowBounds`。
- 未达标或测量失败时 `ok:false`（MCP `isError:true`），关闭本次新建标签，不继续业务导航，不静默降级。
- 未提供 `viewport` 时：若设备「默认打开尺寸」关闭，行为与旧版一致，仅返回 `status:"unspecified"`；若已开启，按默认尺寸处理并区分两种入口（见下节）。
- 不调整已有业务窗口、登录标签或用户个人浏览器。

## 自动开标签的两种入口（共享窗口与独立窗口）

设备级「默认打开尺寸」只描述独立窗口的期望尺寸，不授权调整用户既有窗口。

| 入口 | 目标窗口 | 默认尺寸处理 | 返回状态 |
| --- | --- | --- | --- |
| `new-tab`（用户真实 Edge/Chrome 扩展已连接） | 用户浏览器既有原生窗口，与管理员标签共享 | 不请求新窗口、不调用 `Browser.setWindowBounds`，保留原窗口尺寸与其他标签 | `viewport.status: "shared_window_preserved"`、`applied: false`、`windowType: "shared"`，含实测 `actual`/`final`、`requested` 与有效 `opened.id`，`ok: true`，可继续只读导航与结构读取 |
| `dsh:new-tab` / `agent:new-tab` | 独立 DSH 虚拟浏览器窗口（`mode: isolated`） | 按默认尺寸创建独立窗口并回读 CSS 视口 | `viewport.status: "applied_verified"`、`applied: true`、`windowType: "isolated"`，`requested`/`actual`/`final` 与目标一致，`viewport.cjs verify` 通过 |

- 显式传入 `viewport` 仍要求隔离窗口：共享窗口下返回 `status: "failed"`、`applied: false`、`windowType: "shared"` 及 `VIEWPORT_WINDOW_NOT_ISOLATED`，不静默降级。
- 双会话交叉验证：真实 Edge 保留管理员登录态走普通 `new-tab`，DSH 虚拟浏览器独立窗口走 `dsh:new-tab` 跑测试员工会话；两边访问同一开发站，隔离的是登录态与原生窗口，不是业务数据。
- 不关闭、不移动、不调整用户既有窗口与原有管理员标签；不复制或混用登录态。
- 调用方适配（`dsh-browser-execution/viewport.cjs` 与两份技能说明）不在 npm 包内；其他主机可在技能同步后运行 `pwsh.exe -NoProfile -ExecutionPolicy Bypass -File 'D:\Coding\Axns6666\dsh-control-pc-win\scripts\sync-shared-window-skills.ps1'` 幂等补齐（自动备份，仅匹配已知原文时修改）。

## 统一部署流程（每台独立设备）

```powershell
cd D:\Coding\Axns6666\dsh-control-windows
node scripts/deploy-viewport.cjs build
node scripts/deploy-viewport.cjs check
node scripts/deploy-viewport.cjs swap --tarball dist\viewport\dsh-computer-use-win-0.7.3-viewport.1.tgz --profile "$env:USERPROFILE\.dsh\profiles\desktop" --disable-auto-update
node scripts/deploy-viewport.cjs check
```

在对应 DSH 配置中心重新启用 `dsh-computer-use-win` 并新开会话；若当前会话的宿主周期 reconcile 将该包从 `dsh.profile.bundles` 移除（`cordis.patch.yml` 的 `mcp-dsh-computer-use-win` 插入项仍在），需重启 DSH 宿主后由补丁层加载；新会话的 MCP 工具列表应包含 `viewport` 参数。`swap` 会先备份 `package.json`、`cordis.patch.yml`、`pnpm-lock.yaml` 与原 `node_modules/dsh-computer-use-win`，并保持 `package.json` 依赖名与版本 `0.7.3` 不变，避免 DSH 插件管理器把本地路径识别为外来包后自动禁用。

回退：

```powershell
node scripts/deploy-viewport.cjs rollback --profile "$env:USERPROFILE\.dsh\profiles\desktop"
```

自动更新策略：部署脚本通过 `--disable-auto-update` 将 `cordis.patch.yml` 中该插件的 `autoUpdate` 设为 `false` 并留备份，防止 DSH 自动更新把 `0.7.3-viewport.1` 覆盖回官方 `0.7.3`；升级时重复 `build` + `swap`，回退用 `rollback`。若后续官方发布包含该能力的正式版本，应改回 `autoUpdate: true` 并移除本地覆盖。

## 验收脚本

- `node scripts/real-viewport-acceptance.cjs`：读取 Devflow 动态计划，驱动已安装 MCP 服务完成 3× 目标尺寸、动态改尺寸、不达标失败，并在 `dist/viewport/evidence/` 写入原始 PNG、JSONL 与 `summary.json`。
- `node scripts/real-calibration-compat.cjs`：独立验收旧插件兼容校准流程（普通新建入口打开校准入口 → 点击按钮 → 子页回读实测），输出 `compat-calibration.json`。
- `node scripts/real-devflow-handoff.cjs`：串联 Devflow `viewport.cjs plan` 的原生描述符、当前已安装插件的 `*_set_value` 与 `viewport.cjs verify` 的完整交接验收。
- `node scripts/real-project-isolation.cjs`：两个项目不同配置 + `enabled=false` 的真实浏览器隔离验收。
- `node scripts/real-window-reuse.cjs`：同尺寸窗口复用与不同尺寸独立窗口的真实浏览器验收。
- 单元测试：`node --test test/browser-viewport.mjs`、`node --test tests/browser-viewport.test.cjs`、`git diff --check`。

## dsh-control-windows 0.1.0 最终测试与插件界面参数

- 改名后的发布候选包为 `dsh-control-windows@0.1.0`（工具前缀 `dsh_control_windows_*`，MCP 服务名 `dshcw`），已包含本次目标 CSS 视口能力，并已通过 `check:build`、`check:pack` 与真实浏览器最终测试：
  - 源码包测试证据：`dist/viewport/evidence/dsh-control-windows/summary.json`（3×1920×1080、1440×900 全部 `applied_verified`，7680×4320 明确 `mismatch`，原始 PNG 与 `cssScale=1` 齐全）。
  - 已安装副本测试证据：`dist/viewport/evidence/dsh-control-windows-installed/summary.json`（通过 `deploy-viewport.cjs swap --tarball dist/viewport/dsh-control-windows-0.1.0.tgz` 安装到当前配置后复测一致）。
- 建议并已在插件设置界面新增 3 个「设备级」参数（均需重启 MCP，不改变项目尺寸归属）：
  1. `browserViewportEnabled`（默认 `true`）：设备级启用/停用目标 CSS 视口能力；关闭后传入 `viewport` 会返回 `INVALID_VIEWPORT: target CSS viewport capability is disabled on this device`。
2. `browserViewportDefaultMode`（`isolated` / `reuse_matching`，默认 `isolated`）：调用方未指定 `mode` 时的设备默认策略；调用方显式指定优先。
3. `browserViewportDefaultEnabled`（默认 `false`）与 `browserViewportDefaultWidth`（默认 `1920`）、`browserViewportDefaultHeight`（默认 `1080`）：在配置界面开启「默认打开尺寸」后，调用方未传 `viewport` 的新建标签页也按该宽高打开并回读校验；调用方显式传入 `viewport` 时优先。
  3. `browserViewportScaleGuard`（`observe_only` / `require_1x`，默认 `observe_only`）：默认仅记录设备像素比与网页缩放；`require_1x` 在两者不为 1 时明确失败，绝不自动改变缩放。
- 这三个参数只描述设备能力边界，不保存目标宽高、不读取 Devflow 配置；项目尺寸仍由 Devflow 配置中心与 `.devflow/environment.json` 决定。
- 安装到正式环境：使用 `dsh-control-windows-0.1.0.tgz` 执行 `deploy-viewport.cjs swap --tarball ... --disable-auto-update`，在 DSH 配置中心启用 `dsh-control-windows`，并重启 DSH 宿主加载 `cordis.patch.yml` 的 `mcp-dsh-control-windows` 插入项；回退仍用 `rollback`。
