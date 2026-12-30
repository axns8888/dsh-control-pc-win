# Compatibility entry: delegates to scripts/release.ps1 (single release source of truth).
param(
    [ValidateSet('Check', 'Direct', 'Tag')][string]$Mode = 'Direct',
    [string]$Tag = 'v0.1.0'
)
$entry = Join-Path $PSScriptRoot 'release.ps1'
& $entry
exit $LASTEXITCODE
