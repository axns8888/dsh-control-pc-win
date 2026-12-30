# Windows Computer Use (`dshcw`) — Standard Mode

Managed by `dsh-control-windows` (`dshcw-settings web --harness antigravity` / `dshcw-install settings antigravity`).

## 1. Browser & Desktop Routing

- External local browser priority is currently **OFF**; follow Antigravity's default browser selection unless the user explicitly asks to use their external Edge/Chrome browser or `dshcw`.
- For Windows desktop applications or when the user asks to use `dshcw` / external Edge / Chrome, follow the `dshcw-windows-control` skill: open known URLs directly via `dsh_control_windows_set_value({ elementId: "new-tab", value: "<url>", observeAfter: "outline" })`, call `dsh_control_windows_list_windows` when locating existing tabs or desktop `nativeWindowHandle`s, prefer `source: "extension"` `browserTab` IDs over desktop pixel clicks, and batch multi-step flows via `dsh_control_windows_batch`.

## 2. Quick Settings Access

- Whenever the user asks to open or adjust Windows Computer Use settings (e.g. "打开电脑操控设置", "开启优先外部浏览器"), run `dshcw-install settings antigravity` (or `dshcw-settings web --harness antigravity`) to open the local settings UI in their browser.
