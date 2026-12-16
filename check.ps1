# check.ps1 - Prompto repository gate (pattern after andmetoo/lightcal scripts/check-docs.ts).
# Verifies:
#   1. Version sync: manifest.json (source of truth) vs README badge vs CHANGELOG
#      first entry vs CHANGELOG footer vs AGENTS.md mention.
#   2. Local markdown links in root *.md files (must exist, must stay in repo).
#      External URLs and heading anchors are not validated.
#   3. JS syntax of live files via `node --check` (list mirrors AGENTS.md).
# Warnings only (never fail): trailing whitespace, missing final newline.
# Usage:  .\check.ps1        Exit 0 = pass, exit 1 = errors found.

$ErrorActionPreference = 'Continue'
$root = [System.IO.Path]::GetFullPath($PSScriptRoot)
$errors = New-Object System.Collections.Generic.List[string]
$warnings = New-Object System.Collections.Generic.List[string]

function Add-Err([string]$msg) { $script:errors.Add($msg) }
function Add-Warn([string]$msg) { $script:warnings.Add($msg) }

function Read-Utf8([string]$path) {
    Get-Content -LiteralPath $path -Raw -Encoding UTF8
}

# ------------------------------------------------------------- 1. Version sync
$version = $null
try {
    $manifest = (Read-Utf8 (Join-Path $root 'manifest.json')) | ConvertFrom-Json
    $version = [string]$manifest.version
    if (-not $version) { throw 'version field missing' }
} catch {
    Add-Err "manifest.json: cannot read version ($($_.Exception.Message))"
}

if ($version) {
    # README badge: versao-<X.Y>-blue  (pattern is ASCII-only; file is read as UTF-8)
    $readme = Read-Utf8 (Join-Path $root 'README.md')
    if ($readme -match 'vers.o-([\d.]+)-blue') {
        if ($Matches[1] -ne $version) {
            Add-Err "README.md: badge version '$($Matches[1])' does not match manifest '$version'"
        }
    } else {
        Add-Err "README.md: version badge (versao-X.Y-blue) not found"
    }

    # CHANGELOG first release entry: ## [X.YZ] - YYYY-MM-DD
    $changelog = Read-Utf8 (Join-Path $root 'CHANGELOG.md')
    $entry = [regex]::Match($changelog, '(?m)^## \[([\d.]+)\] - (\d{4}-\d{2}-\d{2})')
    $entryDate = $null
    if (-not $entry.Success) {
        Add-Err 'CHANGELOG.md: first release entry (## [X.YZ] - date) not found'
    } else {
        if ($entry.Groups[1].Value -ne $version) {
            Add-Err "CHANGELOG.md: first entry '$($entry.Groups[1].Value)' does not match manifest '$version'"
        }
        $entryDate = $entry.Groups[2].Value
    }

    # CHANGELOG footer (last 600 chars): DD/MM/YYYY - vX.YZ
    $tail = if ($changelog.Length -gt 600) { $changelog.Substring($changelog.Length - 600) } else { $changelog }
    $footer = [regex]::Match($tail, '(\d{2})/(\d{2})/(\d{4}) - v([\d.]+)')
    if (-not $footer.Success) {
        Add-Err 'CHANGELOG.md: footer "DD/MM/YYYY - vX.YZ" not found'
    } else {
        if ($footer.Groups[4].Value -ne $version) {
            Add-Err "CHANGELOG.md: footer 'v$($footer.Groups[4].Value)' does not match manifest '$version'"
        }
        if ($entryDate) {
            $footerDate = '{0}-{1}-{2}' -f $footer.Groups[3].Value, $footer.Groups[2].Value, $footer.Groups[1].Value
            if ($footerDate -ne $entryDate) {
                Add-Err "CHANGELOG.md: footer date '$footerDate' does not match first entry date '$entryDate'"
            }
        }
    }

    # AGENTS.md mention: `version` (X.YZ)
    $agents = Read-Utf8 (Join-Path $root 'AGENTS.md')
    if ($agents -match 'version` \(([\d.]+)\)') {
        if ($Matches[1] -ne $version) {
            Add-Err "AGENTS.md: version '$($Matches[1])' does not match manifest '$version'"
        }
    } else {
        Add-Err "AGENTS.md: 'version (X.YZ)' mention not found"
    }
}

# ------------------------------------------------------- 2. Local markdown links
$mdFiles = @(Get-ChildItem -LiteralPath $root -File -Filter '*.md')
$linkRe = [regex]'(!?)\[[^\]]*\]\(([^)]+)\)'
$schemeRe = [regex]'^[a-z][a-z0-9+.-]*:'
$rootPrefix = $root.TrimEnd('\') + '\'

foreach ($file in $mdFiles) {
    $content = Read-Utf8 $file.FullName
    if (-not $content) { continue }
    $lines = $content -split "`r?`n"
    $warnCount = 0

    for ($i = 0; $i -lt $lines.Length; $i++) {
        $line = $lines[$i]
        $n = $i + 1

        if ($line -match '[ \t]+$' -and $warnCount -lt 5) {
            Add-Warn "$($file.Name):${n}: trailing whitespace"
            $warnCount++
        }

        foreach ($m in $linkRe.Matches($line)) {
            $target = $m.Groups[2].Value.Trim()
            $target = $target -replace '^<' -replace '>$'
            if ($schemeRe.IsMatch($target) -or $target.StartsWith('//')) { continue }
            $local = ($target -split '#')[0]
            $local = ($local -split '\?')[0]
            if (-not $local) { continue }   # pure anchor, nothing to check

            try { $decoded = [System.Uri]::UnescapeDataString($local) } catch { $decoded = $local }
            $dest = Join-Path $file.DirectoryName $decoded
            try { $destFull = [System.IO.Path]::GetFullPath($dest) } catch { Add-Err "$($file.Name):${n}: bad link path: $target"; continue }

            if (-not $destFull.StartsWith($rootPrefix, [System.StringComparison]::OrdinalIgnoreCase)) {
                Add-Err "$($file.Name):${n}: link leaves repository: $target"
            } elseif (-not (Test-Path -LiteralPath $destFull)) {
                Add-Err "$($file.Name):${n}: missing link target: $target"
            }
        }
    }

    if ($content -and -not $content.EndsWith("`n")) {
        Add-Warn "$($file.Name): missing final newline"
    }
}

# ------------------------------------------------------------ 3. JS syntax check
$jsFiles = @(
    'content.js', 'popup.js', 'popup-drawers.js', 'popup.premium.js',
    'dashboard.js', 'analytics.js', 'shared.js', 'locales.js', 'theme-boot.js', 'welcome.js', 'smart-vars-panel.js',
    'src/background/index.js', 'src/background/lembretes.js', 'src/background/offscreen.js', 'src/lembretes/lembretes.js',
    'src/modules/FormulaWizard.js', 'src/modules/PromptFormatter.js'
)

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Add-Warn 'node not found on PATH - JS syntax checks skipped'
} else {
    foreach ($rel in $jsFiles) {
        $path = Join-Path $root $rel
        if (-not (Test-Path -LiteralPath $path)) {
            Add-Err "${rel}: file not found"
            continue
        }
        $out = & node --check $path 2>&1
        if ($LASTEXITCODE -ne 0) {
            $msg = ($out | Out-String).Trim() -replace '\s*\r?\n\s*', ' | '
            Add-Err "${rel}: syntax check failed - $msg"
        }
    }
}

# ----------------------------------------------------------------------- Report
Write-Host ''
foreach ($e in $errors)   { Write-Host "ERROR   $e" -ForegroundColor Red }
foreach ($w in $warnings) { Write-Host "WARNING $w" -ForegroundColor Yellow }
Write-Host ''
Write-Host ('Checked {0} Markdown + {1} JS files; {2} errors, {3} warnings.' -f $mdFiles.Count, $jsFiles.Count, $errors.Count, $warnings.Count)

if ($errors.Count -gt 0) { exit 1 }
Write-Host 'PASS' -ForegroundColor Green
exit 0
