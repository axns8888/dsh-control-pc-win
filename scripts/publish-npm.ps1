# scripts/publish-npm.ps1
# One-click preflight and publish entry for dsh-control-windows.
# Usage:
#   pwsh.exe -NoProfile -ExecutionPolicy Bypass -File 'D:\Coding\Axns6666\dsh-control-pc-win\scripts\publish-npm.ps1' -Mode Check
#   pwsh.exe -NoProfile -ExecutionPolicy Bypass -File 'D:\Coding\Axns6666\dsh-control-pc-win\scripts\publish-npm.ps1' -Mode Tag      # recommended: tag triggers GitHub Actions trusted publishing
#   pwsh.exe -NoProfile -ExecutionPolicy Bypass -File 'D:\Coding\Axns6666\dsh-control-pc-win\scripts\publish-npm.ps1' -Mode Direct  # terminal npm auth + browser 2FA
param(
  [ValidateSet('Check', 'Tag', 'Direct')][string]$Mode = 'Check',
  [string]$Tag = 'v0.1.0'
)
$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')

function Assert-Condition([bool]$ok, [string]$message) {
  if (-not $ok) { throw $message }
}

$version = (& node -p "require('./package.json').version").Trim()
$name = (& node -p "require('./package.json').name").Trim()
if ($LASTEXITCODE -ne 0) { throw 'Failed to read package.json with node' }
Assert-Condition ($name -eq 'dsh-control-windows') "package.json name mismatch: $name"
Assert-Condition ($Tag -eq "v$version") "Tag $Tag does not match package.json version $version"

$branch = (git branch --show-current).Trim()
Assert-Condition ($branch -eq 'tc-1.0') "Current branch is $branch, expected tc-1.0"
Assert-Condition (-not (git status --porcelain)) 'Working tree is dirty; commit or clean first'

$head = (git rev-parse HEAD).Trim()
$gh = (git rev-parse github/tc-1.0).Trim()
$gitee = (git rev-parse gitee/tc-1.0).Trim()
Assert-Condition ($head -eq $gitee) 'Local HEAD differs from gitee/tc-1.0'
if ($Mode -eq 'Tag') {
  Assert-Condition ($head -eq $gh) 'Local HEAD differs from github/tc-1.0; push tc-1.0 to github first'
} elseif ($head -ne $gh) {
  Write-Output 'WARNING: github/tc-1.0 is behind HEAD; push tc-1.0 to github when network allows.'
}
if ($Mode -eq 'Tag' -and (git tag -l $Tag)) {
  $tagRev = (git rev-parse "$Tag^{commit}").Trim()
  Assert-Condition ($tagRev -eq $head) "Local tag $Tag points to $tagRev, not HEAD $head; move or delete it first"
}

$registry = 'https://registry.npmjs.org/'
$currentRegistry = (npm config get registry).Trim()
if ($currentRegistry -ne $registry) {
  Write-Output "NOTE: current npm registry is $currentRegistry; publish steps will explicitly use $registry"
}
Write-Output "PREFLIGHT OK: $name@$version ($head) on $branch"
npm run check:pack
if ($LASTEXITCODE -ne 0) { throw 'check:pack failed; fix before publishing' }

if ($Mode -eq 'Check') {
  Write-Output 'Browser verification:'
  Write-Output "  1) https://www.npmjs.com/package/$name (confirm package/version is free)"
  Write-Output '  2) https://github.com/axns8888/dsh-control-windows/settings/secrets/actions (confirm npm trusted publisher)'
  Write-Output 'Ready. Run with -Mode Tag (recommended) or -Mode Direct.'
  return
}

if ($Mode -eq 'Tag') {
  Write-Output 'Creating tag and pushing to GitHub to trigger Actions trusted publishing.'
  git tag $Tag $head
  if ($LASTEXITCODE -ne 0) { throw 'git tag failed' }
  git push github "refs/tags/$Tag"
  if ($LASTEXITCODE -ne 0) { throw 'git push tag failed; check remote tag before any retry' }
  Write-Output "Tag pushed: $Tag"
  Write-Output 'Browser verification:'
  Write-Output '  1) https://github.com/axns8888/dsh-control-windows/actions (verify + release jobs)'
  Write-Output "  2) https://www.npmjs.com/package/$name (confirm version $version is live)"
  Write-Output "  3) Local check: npm view $name dist-tags.latest --registry=$registry ; npm pack $name@$version --registry=$registry --json"
  return
}

if ($Mode -eq 'Direct') {
  Write-Output "Publishing to $registry with local npm auth; browser login and OTP may be required."
  npm whoami --registry=$registry
  if ($LASTEXITCODE -ne 0) {
    npm login --registry=$registry --auth-type=web
    if ($LASTEXITCODE -ne 0) { throw 'npm login failed' }
  }
  npm publish --access public --registry=$registry
  if ($LASTEXITCODE -ne 0) { throw 'npm publish failed; verify in browser before retrying' }
  Write-Output "Browser verification: https://www.npmjs.com/package/$name"
  Write-Output "Local check: npm view $name dist-tags.latest --registry=$registry ; npm pack $name@$version --registry=$registry --json"
}
