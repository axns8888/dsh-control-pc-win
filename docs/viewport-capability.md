# Devflow 浏览器目标 CSS 视口能力（部署与验收）

> **二开版说明（最新口径）**：本仓库为 `dsh-control-windows@0.1.0` 独立二开版本，适配器 `mcp-dsh-control-windows`、斜杠命令 `/dshcw`、环境变量 `DSHCW_*`、原生宿主 `com.dsh.control_windows*`；浏览器扩展标识 `lmggmipojkcogaflkojmpciaacecdkfh`（Chrome / Edge）与 `dsh-control-windows@local`（Firefox），**仅开发者模式本地加载，不上架商店**（扩展私钥保存在仓库外 `C:\Users\nikos\.dsh\dsh-control-windows-extension-private.pem`）。npm 可信发布为所有者 `axns8888`、仓库 `dsh-control-windows`、工作流 `release.yml`，一键脚本 `scripts/publish-npm.ps1`。下文若出现 `dsh-computer-use-win`、`0.7.3`、商店链接或 `computeruse.win`，均属上游基线历史资料，不代表二开版当前状态；当前权威口径见 [AGENTS.md](<D:\Coding\Axns6666\dsh-control-pc-win\AGENTS.md>)。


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
- 未提供 `viewport` 时行为与旧版一致，仅返回 `status:"unspecified"`。
- 不调整已有业务窗口、登录标签或用户个人浏览器；扩展通道与 Firefox BiDi 非本次验证范围。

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
- `node scripts/real-project-isolation.cjs`：两个项目不同配置 + `enabled=false` 的真实浏览器隔离验收。
- `node scripts/real-window-reuse.cjs`：同尺寸窗口复用与不同尺寸独立窗口的真实浏览器验收。
- 单元测试：`node --test test/browser-viewport.mjs`、`node --test tests/browser-viewport.test.cjs`、`git diff --check`。
