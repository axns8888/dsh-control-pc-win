$ErrorActionPreference = 'Stop'
$root = 'D:\Coding\Axns6666\dsh-control-pc-win'
$bannerZh = @'
> **二开版说明（最新口径）**：本仓库为 `dsh-control-windows@0.1.0` 独立二开版本，适配器 `mcp-dsh-control-windows`、斜杠命令 `/dshcw`、环境变量 `DSHCW_*`、原生宿主 `com.dsh.control_windows*`；浏览器扩展标识 `lmggmipojkcogaflkojmpciaacecdkfh`（Chrome / Edge）与 `dsh-control-windows@local`（Firefox），**仅开发者模式本地加载，不上架商店**（扩展私钥保存在仓库外 `C:\Users\nikos\.dsh\dsh-control-windows-extension-private.pem`）。npm 可信发布为所有者 `axns8888`、仓库 `dsh-control-windows`、工作流 `release.yml`，一键脚本 `scripts/publish-npm.ps1`。下文若出现 `dsh-computer-use-win`、`0.7.3`、商店链接或 `computeruse.win`，均属上游基线历史资料，不代表二开版当前状态；当前权威口径见 [AGENTS.md](<D:\Coding\Axns6666\dsh-control-pc-win\AGENTS.md>)。
'@
$bannerEn = @'
> **Second-edition note (current state)**: This repository is the independent fork `dsh-control-windows@0.1.0`, adapter `mcp-dsh-control-windows`, command `/dshcw`, env prefix `DSHCW_*`, native host `com.dsh.control_windows*`. Browser extension IDs are `lmggmipojkcogaflkojmpciaacecdkfh` (Chrome / Edge) and `dsh-control-windows@local` (Firefox); **developer-mode local load only, no store listings**. npm trusted publishing: owner `axns8888`, repository `dsh-control-windows`, workflow `release.yml`; one-click helper `scripts/publish-npm.ps1`. References below to `dsh-computer-use-win`, `0.7.3`, store URLs or `computeruse.win` describe upstream baseline history only; current authority is [AGENTS.md](<D:\Coding\Axns6666\dsh-control-pc-win\AGENTS.md>).
'@
$utf8 = [System.Text.UTF8Encoding]::new($false)
$docs = @(Get-ChildItem -LiteralPath $root -Recurse -File | Where-Object { $_.Extension -eq '.md' -and $_.FullName -notmatch '\\node_modules\\|\\.git\\' -and $_.Name -ne 'AGENTS.md' })
foreach ($f in $docs) {
  $text = [System.IO.File]::ReadAllText($f.FullName, [System.Text.Encoding]::UTF8)
  $hadCr = $text.Contains([char]13)
  $lines = @($text -split "`r?`n" | Where-Object { $_ -notmatch '^> \*\*(二开版说明（最新口径）|Second-edition note \(current state\))' })
  while ($lines.Count -gt 1 -and $lines[0] -eq '' -and $lines[1] -eq '') { $lines = @($lines[1..($lines.Count-1)]) }
  $banner = if ($f.Name -match '\.en\.md$') { $bannerEn } else { $bannerZh }
  $insertAt = 0
  if ($lines.Count -gt 0 -and $lines[0].StartsWith('#')) { $insertAt = 1 }
  $outLines = @($lines[0..($insertAt-1)]) + @('', $banner) + @($lines[$insertAt..($lines.Count-1)])
  $nl = if ($hadCr) { "`r`n" } else { "`n" }
  [System.IO.File]::WriteAllText($f.FullName, ($outLines -join $nl), $utf8)
}
Write-Output ('fixed banners in ' + $docs.Count + ' docs')
