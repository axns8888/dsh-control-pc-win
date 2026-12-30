# Mac Codex Computer Use Notes

> **二开版说明（最新口径）**：本仓库为 `dsh-control-windows@0.1.0` 独立二开版本，适配器 `mcp-dsh-control-windows`、斜杠命令 `/dshcw`、环境变量 `DSHCW_*`、原生宿主 `com.dsh.control_windows*`；浏览器扩展标识 `lmggmipojkcogaflkojmpciaacecdkfh`（Chrome / Edge）与 `dsh-control-windows@local`（Firefox），**仅开发者模式本地加载，不上架商店**（扩展私钥保存在仓库外 `C:\Users\nikos\.dsh\dsh-control-windows-extension-private.pem`）。npm 可信发布为所有者 `axns8888`、仓库 `dsh-control-windows`、工作流 `release.yml`，一键脚本 `scripts/publish-npm.ps1`。下文若出现 `dsh-computer-use-win`、`0.7.3`、商店链接或 `computeruse.win`，均属上游基线历史资料，不代表二开版当前状态；当前权威口径见 [AGENTS.md](<D:\Coding\Axns6666\dsh-control-pc-win\AGENTS.md>)。


## Publicly Confirmed

OpenAI documentation for Codex Computer Use says:

- Computer Use is available on macOS at launch.
- Users install the Computer Use plugin in Codex settings.
- macOS prompts for Screen Recording and Accessibility permissions.
- Screen Recording lets Codex see the target app.
- Accessibility lets Codex click, type, and navigate.
- Codex asks for app-level approval before it can use an app.
- Computer Use can view screen content, take screenshots, and interact with windows, menus, keyboard input, and clipboard state.

Sources:

- https://developers.openai.com/codex/app/computer-use
- https://openai.com/index/codex-for-almost-everything/
- https://developers.openai.com/api/docs/guides/tools-computer-use

## Not Publicly Confirmed

The public docs do not state the private macOS implementation classes, binaries, or exact framework calls. In particular, they do not explicitly say "Codex uses AXUIElement".

## Engineering Inference

On macOS, Accessibility permission is the operating-system gate that allows assistive apps to inspect and operate other apps. The structured macOS API behind this class of capability is the Accessibility API, commonly used through `AXUIElement` and related APIs. Therefore it is reasonable to infer that Codex Computer Use uses macOS accessibility capabilities, but this repository does not claim private-source confirmation.

## Windows Mapping

The Windows equivalent to macOS Accessibility for app structure and controls is Microsoft UI Automation:

- macOS Screen Recording maps to Windows screenshot capture.
- macOS Accessibility app control maps to Windows UI Automation plus input injection.
- Codex app approvals map to skill-level and tool-use discipline in this local plugin.

This plugin implements the Windows side with `System.Windows.Automation` for structure and `user32.dll` plus `SendKeys` for input.

