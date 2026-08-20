[CmdletBinding()]
param(
    [string]$Version = "0.1.0"
)

$ErrorActionPreference = "Stop"
$projectRoot = Split-Path -Parent $PSScriptRoot
$distDirectory = Join-Path $projectRoot "dist"
$archiveName = "rs-payments-$Version.zip"
$archivePath = Join-Path $distDirectory $archiveName
$checksumPath = "$archivePath.sha256"

$resolvedProjectRoot = [IO.Path]::GetFullPath($projectRoot).TrimEnd([IO.Path]::DirectorySeparatorChar)
$resolvedDistDirectory = [IO.Path]::GetFullPath($distDirectory)
$resolvedArchivePath = [IO.Path]::GetFullPath($archivePath)
$expectedPrefix = "$resolvedProjectRoot$([IO.Path]::DirectorySeparatorChar)"

if (-not $resolvedDistDirectory.StartsWith($expectedPrefix, [StringComparison]::OrdinalIgnoreCase) -or
    -not $resolvedArchivePath.StartsWith($resolvedDistDirectory + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) {
    throw "Refusing to verify outside the project dist directory."
}

if (-not (Test-Path -LiteralPath $archivePath) -or -not (Test-Path -LiteralPath $checksumPath)) {
    throw "Release archive or checksum is missing."
}

$manifestVersion = (Get-Content -Raw -LiteralPath (Join-Path $projectRoot "manifest.json") | ConvertFrom-Json).version
$packageVersion = (Get-Content -Raw -LiteralPath (Join-Path $projectRoot "package.json") | ConvertFrom-Json).version
if ($Version -ne $manifestVersion -or $Version -ne $packageVersion) {
    throw "Requested, manifest, and package versions must match."
}

$checksumLine = (Get-Content -Raw -LiteralPath $checksumPath).Trim()
$escapedArchiveName = [Regex]::Escape($archiveName)
if ($checksumLine -notmatch "^([a-f0-9]{64})  $escapedArchiveName$") {
    throw "Checksum file format is invalid."
}

$expectedHash = $Matches[1]
$actualHash = (Get-FileHash -Algorithm SHA256 -LiteralPath $archivePath).Hash.ToLowerInvariant()
if ($actualHash -ne $expectedHash) {
    throw "Release archive checksum does not match."
}

Add-Type -AssemblyName System.IO.Compression.FileSystem
$archive = [IO.Compression.ZipFile]::OpenRead($archivePath)
try {
    $entries = @($archive.Entries | ForEach-Object { $_.FullName.Replace("\", "/") })
} finally {
    $archive.Dispose()
}

$requiredEntries = @(
    "manifest.json",
    "LICENSE",
    "PRIVACY.md",
    "README.md",
    "CHANGELOG.md",
    "source/background.js",
    "source/shared/core.js",
    "source/targets/alternative-payments-main.js"
)

$missingEntries = @($requiredEntries | Where-Object { $_ -notin $entries })
if ($missingEntries.Count -gt 0) {
    throw "Release archive is missing required files: $($missingEntries -join ', ')"
}

$unsafeEntries = @($entries | Where-Object {
    $_.StartsWith("/", [StringComparison]::Ordinal) -or
    $_.StartsWith("../", [StringComparison]::Ordinal) -or
    $_.Contains("/../", [StringComparison]::Ordinal)
})
if ($unsafeEntries.Count -gt 0) {
    throw "Release archive contains unsafe paths."
}

[pscustomobject]@{
    Archive = $archivePath
    SHA256 = $actualHash
    Entries = $entries.Count
}
