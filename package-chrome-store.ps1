# Prompto Chrome Web Store Packaging Script
# Fixes Windows \ path separator issue in zip entries
# Usage: .\package-chrome-store.ps1

$ErrorActionPreference = "Stop"

# Read version from manifest.json
$manifest = Get-Content "manifest.json" | ConvertFrom-Json
$version = $manifest.version
$zipName = "prompto-v$version-chrome-store.zip"
$zipPath = Join-Path $PSScriptRoot $zipName

Write-Host "Packaging Prompto v$version for Chrome Web Store..." -ForegroundColor Cyan

# Remove old zip if exists
if (Test-Path $zipPath) {
    Remove-Item $zipPath -Force
    Write-Host "Removed old $zipName" -ForegroundColor Yellow
}

# Files and directories to include (runtime only)
$includeFiles = @(
    # Core files
    "manifest.json",
    "content.js",
    "locales.js",
    "shared.js",
    "popup.html",
    "popup.js",
    "popup-drawers.js",
    "smart-vars-panel.js",
    "smart-vars.css",
    "popup.premium.js",
    "dashboard.html",
    "dashboard.js",
    "dashboard-inline.css",
    "analytics.html",
    "analytics.js",
    "baseline.css",
    "theme-boot.js",
    "welcome.html",
    "welcome.js",
    "smart_variables.json",
    "agilson_rules.json",
    
    # Stamps module
    "stamps.html",
    "stamps.css",
    
    # S360 module
    "s360.html"
)

$includeDirs = @(
    # Directories
    "quill",
    "vendor",
    "NivelDesenho",
    "Nivel_Toast",
    "_locales",
    "src"
)

# Individual icon files (not the whole icons/ dir - it has junk)
$includeIcons = @(
    "icons/icon16.png",
    "icons/icon32.png",
    "icons/icon48.png",
    "icons/icon128.png"
)

# Use .NET ZipArchive for proper forward-slash paths
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

Write-Host "Creating $zipName with forward-slash paths..." -ForegroundColor Green

$zip = [System.IO.Compression.ZipFile]::Open($zipPath, [System.IO.Compression.ZipArchiveMode]::Create)

try {
    # Helper function to add file with forward-slash path
    function Add-FileToZip($filePath, $entryName) {
        if (Test-Path $filePath) {
            $entryName = $entryName.Replace('\', '/')
            [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $filePath, $entryName, [System.IO.Compression.CompressionLevel]::Optimal) | Out-Null
        }
    }
    
    # Helper function to add directory recursively
    function Add-DirToZip($dirPath, $baseName) {
        if (-not (Test-Path $dirPath)) { return }
        
        $files = Get-ChildItem -Path $dirPath -Recurse -File
        foreach ($file in $files) {
            $relativePath = $file.FullName.Substring($dirPath.Length + 1)
            $entryName = "$baseName/$relativePath"
            Add-FileToZip $file.FullName $entryName
        }
    }
    
    # Add individual files
    foreach ($file in $includeFiles) {
        $filePath = Join-Path $PSScriptRoot $file
        Add-FileToZip $filePath $file
    }
    
    # Add directories
    foreach ($dir in $includeDirs) {
        $dirPath = Join-Path $PSScriptRoot $dir
        Add-DirToZip $dirPath $dir
    }
    
    # Add specific icon files (not the whole icons/ dir)
    foreach ($icon in $includeIcons) {
        $iconPath = Join-Path $PSScriptRoot $icon
        Add-FileToZip $iconPath $icon
    }
    
    Write-Host "Successfully created $zipName" -ForegroundColor Green
    Write-Host "Size: $([math]::Round((Get-Item $zipPath).Length / 1MB, 2)) MB" -ForegroundColor Cyan
    
    # List contents for verification
    Write-Host "`nZip contents:" -ForegroundColor Yellow
    $zip.Entries | ForEach-Object { Write-Host "  $_" }
}
finally {
    $zip.Dispose()
}

Write-Host "`nReady for Chrome Web Store upload!" -ForegroundColor Green
