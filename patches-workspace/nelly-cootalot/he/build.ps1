param(
    [Parameter(Mandatory)][string]$Game,
    [Parameter(Mandatory)][string]$Stage,
    [Parameter(Mandatory)][string]$Cecil,
    [Parameter(Mandatory)][string]$Dotnet,
    [Parameter(Mandatory)][string]$Compiler,
    [string]$Python='python'
)
$ErrorActionPreference='Stop'
$Game=(Resolve-Path $Game).Path
$Stage=$ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Stage)
if (Test-Path -LiteralPath $Stage) {throw 'Choose a new staging directory'}
if ($Stage.StartsWith("$Game\",[StringComparison]::OrdinalIgnoreCase)){throw 'Stage outside the game'}
$bundle="$Game/Nelly_Data/data.unity3d"
if ((Get-FileHash "$Game/Nelly_Data/Managed/Assembly-CSharp.dll").Hash -ne '7A60C75B762534320E048AC6ED152FDE3B031CB0C3583BE3619C16CA1B1D8CAD' -or
    (Get-FileHash $bundle).Hash -ne 'A712DD5BAEB452282DAD7FCF7370E01EF54805A2C7EB9732B350468E43E0EB19' -or
    (Get-FileHash "$Game/Nelly_Data/Managed/UnityEngine.UI.dll").Hash -ne '953348760573E70C5D04783BCAA91C64F08374171E406905FA3B506F756D195E') {
    throw 'Expected Steam build 20382796'
}
function Invoke-NellyPython {
    & $Python @args
    if ($LASTEXITCODE) { throw "Failed to run $args" }
}
Invoke-NellyPython "$PSScriptRoot/extract.py" $bundle
Invoke-NellyPython "$PSScriptRoot/catalog.py"
Invoke-NellyPython "$PSScriptRoot/fonts.py"
Invoke-NellyPython "$PSScriptRoot/audit_fonts.py"
Invoke-NellyPython -m unittest discover -s $PSScriptRoot
& "$PSScriptRoot/test_visual.ps1"
Copy-Item -LiteralPath $Game -Destination $Stage -Recurse
& "$PSScriptRoot/renderer.ps1" $Game $Stage $Cecil $Dotnet $Compiler
Invoke-NellyPython "$PSScriptRoot/bundle.py" $bundle "$Stage/Nelly_Data/data.unity3d"
