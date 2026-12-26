# Requires Windows, Rust/Cargo, and Bun. Reads owned games; never patches them.
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)][string]$Config,
    [string]$Report = (Join-Path (Get-Location) ("kitor-windows-validation-" + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.json')),
    [switch]$IncludeCandidates
)
$ErrorActionPreference = 'Stop'
if ($env:OS -ne 'Windows_NT') { throw 'Run this entry point on Windows.' }
$Config = (Resolve-Path -LiteralPath $Config).Path
$Report = [System.IO.Path]::GetFullPath($Report)
if (Test-Path -LiteralPath $Report) { throw 'Report exists. Choose a new -Report filename.' }
if (-not (Get-Command cargo -ErrorAction SilentlyContinue)) { throw 'Install Rust/Cargo, then reopen PowerShell.' }
if (-not (Get-Command bun -ErrorAction SilentlyContinue)) { throw 'Install Bun, then reopen PowerShell.' }
$env:KITOR_VALIDATION_BUN = (Get-Command bun).Source
$BuildDirectory = Join-Path ([System.IO.Path]::GetTempPath()) 'kitor-windows-validation-build'
$CargoCache = if ($env:CARGO_HOME) { $env:CARGO_HOME } else { Join-Path $env:USERPROFILE '.cargo' }
& $env:KITOR_VALIDATION_BUN (Join-Path $PSScriptRoot "validation_preflight.ts") $Config $PSScriptRoot $Report $BuildDirectory $CargoCache
if ($LASTEXITCODE -ne 0) { throw 'Read-only game safety preflight failed before Cargo was invoked.' }
$Manifest = Join-Path $PSScriptRoot 'lifecycle-harness/Cargo.toml'
Write-Host 'Building the native disposable validation tool. Your games remain read-only sources.'
& cargo build --manifest-path $Manifest --release --locked --bin validate_owned_games --target-dir $BuildDirectory
if ($LASTEXITCODE -ne 0) { throw 'Rust validator build failed.' }
$Executable = Join-Path $BuildDirectory 'release/validate_owned_games.exe'
$ValidatorArgs = @($Config, $Report)
if ($IncludeCandidates) { $ValidatorArgs += '--include-candidates' }
& $Executable @ValidatorArgs
$ValidationExitCode = $LASTEXITCODE
if (Test-Path -LiteralPath $Report) {
    Write-Host "Report: $Report"
    Write-Host 'This validates install/uninstall on disposable file subsets. Gameplay has not been tested.'
}
exit $ValidationExitCode
