[CmdletBinding()]
param(
    [string]$ExpectedPackage = 'dsh-control-windows',
    [string]$Branch = 'tc-1.0',
    [string]$Registry = 'https://registry.npmjs.org/',
    [switch]$AllowGithubBehind
)

# Single release entry adapted from D:\Coding\Axns8888\my-dsh-plugin\dsh-multica-cli\scripts\release.ps1
# package.json version is the single source of truth.
$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$githubRemote = 'https://github.com/axns8888/dsh-control-windows.git'
$giteeRemote = 'https://gitee.com/axns6666/dsh-control-windows.git'

function Invoke-GitChecked {
    param([Parameter(Mandatory)][string[]]$GitArgs, [Parameter(Mandatory)][string]$Failure)
    & git @GitArgs
    if ($LASTEXITCODE -ne 0) { throw "$Failure (git exit $LASTEXITCODE)" }
}

Push-Location $repo
try {
    $pkgName = (& node -p "require('./package.json').name").Trim()
    $version = (& node -p "require('./package.json').version").Trim()
    if ($LASTEXITCODE -ne 0) { throw 'Failed to read package.json with node' }
    if ($pkgName -ne $ExpectedPackage) { throw "package.json name mismatch: $pkgName" }
    if ($version -notmatch '^\d+\.\d+\.\d+$') { throw "Version must be SemVer x.y.z; got '$version'" }
    Write-Host "Release target: $ExpectedPackage@$version -> $Branch / latest (registry $Registry)"

    $branchNow = (& git branch --show-current).Trim()
    if ($LASTEXITCODE -ne 0 -or $branchNow -ne $Branch) { throw "Current branch '$branchNow', expected '$Branch'" }
    $ghUrl = ((& git remote get-url github) -join '').Trim()
    $giteeUrl = ((& git remote get-url gitee) -join '').Trim()
    if ($ghUrl -ne $githubRemote) { throw "github remote mismatch: $ghUrl" }
    if ($giteeUrl -ne $giteeRemote) { throw "gitee remote mismatch: $giteeUrl" }
    if (@(& git status --porcelain).Count -gt 0) { throw 'Working tree is dirty; commit or clean first.' }

    $npm = (Get-Command npm -ErrorAction Stop).Source
    & $npm whoami --registry $Registry | Out-Null
    if ($LASTEXITCODE -ne 0) {
        Write-Host 'Login to official npm registry in this terminal (browser auth + OTP).'
        & $npm login --registry $Registry --auth-type=web
        if ($LASTEXITCODE -ne 0) { throw 'npm login failed; nothing published.' }
        & $npm whoami --registry $Registry | Out-Null
        if ($LASTEXITCODE -ne 0) { throw 'npm whoami still failed after login.' }
    }

    $viewOut = & $npm view "$ExpectedPackage@$version" version --registry $Registry 2>&1
    if ($LASTEXITCODE -eq 0) {
        $liveLatest = (& $npm view $ExpectedPackage dist-tags.latest --registry $Registry 2>$null).Trim()
        if ($liveLatest -eq $version) {
            Write-Host "ALREADY PUBLISHED OK: $ExpectedPackage@$version; latest=$liveLatest; nothing to republish."
            exit 0
        }
        throw "$ExpectedPackage@$version exists but dist-tags.latest='$liveLatest'; inspect registry before any action."
    }
    if (($viewOut -join "`n") -notmatch '(?i)(E404|404 Not Found|No match found for version)') {
        throw ("Cannot verify version availability: " + ($viewOut -join "`n"))
    }

    foreach ($remote in @('github', 'gitee')) {
        & git fetch $remote 2>$null | Out-Null
        if ($LASTEXITCODE -ne 0) {
            Write-Host "WARNING: git fetch $remote failed (network); checking existing tracking refs."
        }
    }
    foreach ($remote in @('github', 'gitee')) {
        $counts = ((& git rev-list --left-right --count "HEAD...$remote/$Branch") -join '').Trim() -split '\s+'
        if ($LASTEXITCODE -ne 0 -or $counts.Count -ne 2 -or $counts[0] -ne '0' -or $counts[1] -ne '0') {
            if ($AllowGithubBehind -and $remote -eq 'github' -and $counts[0] -gt '0' -and $counts[1] -eq '0' -and $Mode -ne 'Tag') {
                Write-Output "WARNING: github/$Branch is behind HEAD by $($counts[0]) commit(s); allowed by -AllowGithubBehind. Push to GitHub when network allows."
                continue
            }
            throw "Local and $remote/$Branch diverged (ahead=$($counts[0]), behind=$($counts[1])); push or sync first."
        }
    }

    $readme = Join-Path $repo 'README.md'
    $text = [System.IO.File]::ReadAllText($readme, [System.Text.Encoding]::UTF8)
    $updated = [regex]::Replace($text, '(?<=dsh-control-windows@)\d+\.\d+\.\d+', $version, 1)
    if ($updated -cne $text) {
        [System.IO.File]::WriteAllText($readme, $updated, [System.Text.UTF8Encoding]::new($false))
        throw 'README.md version banner updated; commit and sync both remotes, then re-run release.'
    }

    & npm run check:pack
    if ($LASTEXITCODE -ne 0) { throw 'check:pack failed.' }
    & npm run selftest
    if ($LASTEXITCODE -ne 0) { throw 'selftest failed.' }
    foreach ($file in @('mcp/server.mjs', 'mcp/dsh-plugin.mjs', 'scripts/deploy-viewport.cjs')) {
        if (Test-Path -LiteralPath $file) { & node --check $file; if ($LASTEXITCODE -ne 0) { throw "node --check failed: $file" } }
    }

    Write-Host 'Source is clean and synced. Confirm to publish npm latest (Enter to continue, Ctrl+C to cancel).'
    Read-Host | Out-Null
    & $npm publish --access public --tag latest --registry $Registry
    if ($LASTEXITCODE -ne 0) { throw 'npm publish failed; verify registry state before any retry.' }

    Write-Host 'Waiting for registry convergence (30s poll, up to 10 minutes).'
    $deadline = [DateTime]::UtcNow.AddMinutes(10)
    do {
        $viewVersion = & $npm view "$ExpectedPackage@$version" version --json --registry $Registry 2>$null
        $versionExit = $LASTEXITCODE
        $viewLatest = & $npm view $ExpectedPackage dist-tags.latest --json --registry $Registry 2>$null
        $latestExit = $LASTEXITCODE
        $published = if ($versionExit -eq 0) { ($viewVersion -join '').Trim('"', "`r", "`n", ' ') } else { '' }
        $latest = if ($latestExit -eq 0) { ($viewLatest -join '').Trim('"', "`r", "`n", ' ') } else { '' }
        if ($published -eq $version -and $latest -eq $version) {
            Write-Host "PUBLISHED OK: $ExpectedPackage@$version; latest=$latest; registry=$Registry"
            exit 0
        }
        if ([DateTime]::UtcNow -ge $deadline) { throw 'npm publish succeeded but registry did not converge within 10 minutes; do not republish.' }
        Write-Host "Waiting: version='$published', latest='$latest'; retry in 30s."
        Start-Sleep -Seconds 30
    } while ($true)
}
finally { Pop-Location }
