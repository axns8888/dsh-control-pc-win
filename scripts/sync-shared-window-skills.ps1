# Idempotent caller-side patch for shared-window viewport handoff.
# Reads scripts/shared-window-skills-patches.json; backs up before editing; never overwrites unknown content.
[CmdletBinding()]
param([string]$SkillsRoot = (Join-Path $env:USERPROFILE '.agents\skills'))
$ErrorActionPreference = 'Stop'
$patchFile = Join-Path $PSScriptRoot 'shared-window-skills-patches.json'
$patches = Get-Content -LiteralPath $patchFile -Raw -Encoding utf8 | ConvertFrom-Json
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$backup = Join-Path $env:USERPROFILE ('.dsh\dsh-control-windows\skills-backup-' + $stamp)
$summary = @()
foreach ($p in $patches) {
  $target = Join-Path $SkillsRoot $p.file
  if (!(Test-Path -LiteralPath $target)) { $summary += [pscustomobject]@{ file = $p.file; status = 'missing' }; continue }
  $text = [System.IO.File]::ReadAllText($target, [System.Text.Encoding]::UTF8)
  if ($text.Contains($p.replace)) { $summary += [pscustomobject]@{ file = $p.file; status = 'already_patched' }; continue }
  if (!$text.Contains($p.find)) { $summary += [pscustomobject]@{ file = $p.file; status = 'unexpected_content' }; continue }
  $bakDir = Join-Path $backup (Split-Path $p.file -Parent)
  New-Item -ItemType Directory -Path $bakDir -Force | Out-Null
  Copy-Item -LiteralPath $target -Destination (Join-Path $bakDir (Split-Path $p.file -Leaf))
  $updated = $text.Replace($p.find, $p.replace)
  [System.IO.File]::WriteAllText($target, $updated, [System.Text.UTF8Encoding]::new($false))
  $summary += [pscustomobject]@{ file = $p.file; status = 'patched' }
}
if (($summary | Where-Object { $_.status -eq 'patched' }).Count -gt 0) { Write-Host ("Backup: " + $backup) }
$summary | ConvertTo-Json -Depth 3