[CmdletBinding()]
param(
    [string]$Version = "0.1.0"
)

$ErrorActionPreference = "Stop"
$projectRoot = Split-Path -Parent $PSScriptRoot
$distDirectory = Join-Path $projectRoot "dist"
$stageDirectory = Join-Path $distDirectory "rs-payments-$Version"
$archivePath = Join-Path $distDirectory "rs-payments-$Version.zip"
$checksumPath = "$archivePath.sha256"

$resolvedProjectRoot = [IO.Path]::GetFullPath($projectRoot).TrimEnd([IO.Path]::DirectorySeparatorChar)
$resolvedDistDirectory = [IO.Path]::GetFullPath($distDirectory)
$resolvedStageDirectory = [IO.Path]::GetFullPath($stageDirectory)
$expectedPrefix = "$resolvedProjectRoot$([IO.Path]::DirectorySeparatorChar)"

if (-not $resolvedDistDirectory.StartsWith($expectedPrefix, [StringComparison]::OrdinalIgnoreCase) -or
    -not $resolvedStageDirectory.StartsWith($resolvedDistDirectory + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) {
    throw "Refusing to build outside the project dist directory."
}

if (Test-Path -LiteralPath $stageDirectory) {
    Remove-Item -LiteralPath $stageDirectory -Recurse -Force
}
New-Item -ItemType Directory -Path $stageDirectory -Force | Out-Null

$runtimeEntries = @(
    "manifest.json",
    "LICENSE",
    "PRIVACY.md",
    "README.md",
    "CHANGELOG.md",
    "source"
)

foreach ($entry in $runtimeEntries) {
    $sourcePath = Join-Path $projectRoot $entry
    if (-not (Test-Path -LiteralPath $sourcePath)) {
        throw "Missing release input: $entry"
    }
    Copy-Item -LiteralPath $sourcePath -Destination $stageDirectory -Recurse -Force
}

if (Test-Path -LiteralPath $archivePath) {
    Remove-Item -LiteralPath $archivePath -Force
}
if (Test-Path -LiteralPath $checksumPath) {
    Remove-Item -LiteralPath $checksumPath -Force
}

Compress-Archive -Path (Join-Path $stageDirectory "*") -DestinationPath $archivePath -CompressionLevel Optimal
$hash = (Get-FileHash -Algorithm SHA256 -LiteralPath $archivePath).Hash.ToLowerInvariant()
Set-Content -LiteralPath $checksumPath -Value "$hash  $(Split-Path -Leaf $archivePath)" -Encoding ascii

[pscustomobject]@{
    Archive = $archivePath
    SHA256 = $hash
}
