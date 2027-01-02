# Self-contained, idempotent caller-side patch for shared-window viewport handoff.
# Works across DevFlow skill baseline versions: structural match for viewport.cjs,
# additive marker section for SKILL.md. Never overwrites unknown content.
[CmdletBinding()]
param([string]$SkillsRoot = (Join-Path $env:USERPROFILE '.agents\skills'))
$ErrorActionPreference = 'Stop'
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$backup = Join-Path $env:USERPROFILE ('.dsh\dsh-control-windows\skills-backup-' + $stamp)
$summary = @()
function Save-Backup($target, $rel) {
  $bakDir = Join-Path $backup (Split-Path $rel -Parent)
  New-Item -ItemType Directory -Path $bakDir -Force | Out-Null
  Copy-Item -LiteralPath $target -Destination (Join-Path $bakDir (Split-Path $rel -Leaf))
}

# 1) viewport.cjs: insert shared_window_preserved handoff before the strict applied_verified check.
$vpRel = 'dsh-browser-execution\viewport.cjs'
$vp = Join-Path $SkillsRoot $vpRel
if (!(Test-Path -LiteralPath $vp)) {
  $summary += [pscustomobject]@{ file=$vpRel; status='missing' }
} else {
  $text = [System.IO.File]::ReadAllText($vp, [System.Text.Encoding]::UTF8)
  $nl = if ($text.Contains("`r`n")) { "`r`n" } else { "`n" }
  if ($text.Contains('shared_window_preserved')) {
    $summary += [pscustomobject]@{ file=$vpRel; status='already_patched' }
  } else {
    $m = [regex]::Match($text, '(?m)^([ \t]*)if\s*\(\s*!vp\s*\|\|\s*vp\.status\s*!==\s*''applied_verified''\s*\)\s*return fail\(')
    if (!$m.Success) {
      $m2 = [regex]::Match($text, '(?m)^([ \t]*)if\s*\(\s*vp\.status\s*!==\s*''applied_verified''\s*\)\s*return fail\(')
      $m = $m2
    }
    if (!$m.Success) {
      $summary += [pscustomobject]@{ file=$vpRel; status='unexpected_content'; hint='applied_verified guard not found' }
    } else {
      $indent = $m.Groups[1].Value
      $block = [string]::Join($nl, @(
        ($indent + '// A shared user window is deliberately left at its original size; this is a'),
        ($indent + '// valid read-only handoff. Isolated windows keep the strict contract below.'),
        ($indent + 'if (vp.status === ''shared_window_preserved'' && vp.applied === false && vp.windowType === ''shared'') {'),
        ($indent + '  return { verified: true, sharedWindowPreserved: true, opened: openedId, observed: vp };'),
        ($indent + '}')
      ))
      Save-Backup $vp $vpRel
      $updated = $text.Insert($m.Index, $block + $nl)
      [System.IO.File]::WriteAllText($vp, $updated, [System.Text.UTF8Encoding]::new($false))
      $summary += [pscustomobject]@{ file=$vpRel; status='patched' }
    }
  }
}

# 2) SKILL.md: append one idempotent clarification block; no assumption about baseline wording.
$marker = '<!-- dshcw-shared-window-handoff -->'
$note = [string]::Join("`n", @(
  '',
  $marker,
  '## 共享窗口与独立窗口交接（dsh-control-windows 0.1.9+）',
  '',
  '普通 `new-tab` 落在用户真实浏览器的共享原生窗口时，插件保留原窗口尺寸与其他标签，返回 `status:"shared_window_preserved"`、`applied:false`、`windowType:"shared"` 与有效 `opened.id`；`viewport.cjs verify` 返回 `sharedWindowPreserved:true`，可继续只读导航与结构读取，不视为失败，也不得声称已套用默认尺寸。需要独立视口或隔离登录态时用 `dsh:new-tab`，它仍严格返回 `status:"applied_verified"` 且目标与实测一致。',
  '',
  'Shared-window handoff (dsh-control-windows 0.1.9+): a plain `new-tab` in the user''s connected browser preserves the existing native window and returns `shared_window_preserved`, `applied:false`, `windowType:"shared"` with a valid `opened.id`; `viewport.cjs verify` returns `sharedWindowPreserved:true` and read-only navigation may continue. Use `dsh:new-tab` for an isolated viewport or sign-in session, which keeps the strict `applied_verified` contract.'
))
foreach ($rel in @('dsh-browser-execution\SKILL.md', 'axns-devflow-ext-browser-control\SKILL.md')) {
  $target = Join-Path $SkillsRoot $rel
  if (!(Test-Path -LiteralPath $target)) { $summary += [pscustomobject]@{ file=$rel; status='missing' }; continue }
  $text = [System.IO.File]::ReadAllText($target, [System.Text.Encoding]::UTF8)
  if ($text.Contains($marker)) { $summary += [pscustomobject]@{ file=$rel; status='already_patched' }; continue }
  Save-Backup $target $rel
  $nl = if ($text.Contains("`r`n")) { "`r`n" } else { "`n" }
  $append = ($note -replace "`n", $nl)
  $sep = if ($text.EndsWith($nl)) { '' } else { $nl }
  [System.IO.File]::WriteAllText($target, $text + $sep + $append + $nl, [System.Text.UTF8Encoding]::new($false))
  $summary += [pscustomobject]@{ file=$rel; status='patched' }
}
if (($summary | Where-Object { $_.status -eq 'patched' }).Count -gt 0) { Write-Host ("Backup: " + $backup) }
$summary | ConvertTo-Json -Depth 3