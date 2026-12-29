param(
    [string]$Data="C:/SteamLibrary/steamapps/common/Four Last Things/Four Last Things_Data",
    [string]$Python="$HOME/AppData/Local/Programs/Python/Python311/python.exe"
)
$ErrorActionPreference='Stop'
$root=(Resolve-Path "$PSScriptRoot/../../../..").Path
$env:PYTHONPATH="$root/dist/four-tools"
$payload="$root\dist\four-visual\payload"
$work="$payload\work"
& $Python "$PSScriptRoot/build_art.py" $Data $work
if ($LASTEXITCODE) { throw 'Artwork validation or shaping failed' }
& "$env:WINDIR/Microsoft.NET/Framework64/v4.0.30319/csc.exe" /nologo /optimize+ /reference:System.Drawing.dll "/out:$work\Compose.exe" "$PSScriptRoot\Compose.cs"
if ($LASTEXITCODE) { throw 'Artwork compiler build failed' }
& "$work\Compose.exe" $work "$payload/FourArt"
if ($LASTEXITCODE) { throw 'Artwork composition failed' }
