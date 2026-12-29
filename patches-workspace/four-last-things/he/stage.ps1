param([switch]$Probe,[string]$Game='C:/SteamLibrary/steamapps/common/Four Last Things')
$ErrorActionPreference='Stop'
$root=(Resolve-Path "$PSScriptRoot/../../..").Path
$out="$root/dist/four-he"
$stage="$root/dist/four-stage/Four Last Things_Data"
New-Item -ItemType Directory -Force $out | Out-Null
$src="$Game/Four Last Things_Data/Managed"
$dotnet="$root/dist/owlboy-tools/dotnet"
$framework="$env:WINDIR/Microsoft.NET/Framework64/v4.0.30319"
if ((Get-FileHash "$src/Assembly-CSharp.dll").Hash -ne '71281181F296593AC9A45B6DCE4919A84E3E7AB031FB79588F5D0214DDF1F557') {throw 'Unexpected game build'}
if (!(Test-Path "$stage/Managed") -or (Resolve-Path "$stage/Managed").Path -eq (Resolve-Path $src).Path) { throw 'Need isolated copy' }
function Invoke-FourCompile($refs,$files) {
    & "$dotnet/dotnet.exe" "$dotnet/sdk/9.0.320/Roslyn/bincore/csc.dll" /nologo /deterministic /nostdlib /optimize+ @refs @files
    if ($LASTEXITCODE) {throw 'Compiler failed'}
}
Copy-Item "$root/dist/owlboy-tools/dotnet-home/.nuget/packages/mono.cecil/0.11.6/lib/net40/Mono.Cecil.dll" $out
$env:PYTHONPATH="$root/dist/four-tools"
foreach ($script in "build_font.py","encode.py") {
    & "$HOME/AppData/Local/Programs/Python/Python311/python.exe" "$PSScriptRoot/$script" $out
    if ($LASTEXITCODE) {throw "Build failed for $script"}
}
$refs='mscorlib','System','System.Core' | ForEach-Object {"/reference:$framework/$_.dll"}
Invoke-FourCompile $refs @("/out:$out/Patch.exe","/reference:$out/Mono.Cecil.dll","$PSScriptRoot/Patch.cs")
$refs='mscorlib','netstandard','System','System.Core','Assembly-CSharp','UnityEngine.CoreModule','UnityEngine.UI','UnityEngine.UIModule','UnityEngine.TextRenderingModule','Unity.TextMeshPro','UnityEngine.TextCoreFontEngineModule','UnityEngine.TextCoreTextEngineModule','UnityEngine.ImageConversionModule','UnityEngine.ScreenCaptureModule','UnityEngine.AudioModule' | ForEach-Object {"/reference:$src/$_.dll"}
$runtimeFiles=@('/target:library',"/out:$out/FourHebrew.dll","$PSScriptRoot/FourHebrew.cs","$PSScriptRoot/visual-assets/FourArtwork.cs")
if ($Probe) { $runtimeFiles+="$PSScriptRoot/tests/RenderProbe.cs" }
Invoke-FourCompile $refs $runtimeFiles
& "$out/Patch.exe" "$src/Assembly-CSharp.dll" "$out/FourHebrew.dll" "$out/Assembly-CSharp.dll"
if ($LASTEXITCODE) {throw 'Assembly build failed'}
Copy-Item "$out/Assembly-CSharp.dll","$out/FourHebrew.dll" "$stage/Managed"
Copy-Item "$out/KitorFour.ttf","$PSScriptRoot/fonts/DavidLibre-OFL.txt" $stage
Copy-Item "$out/FourHebrew.csv" "$stage/FourHebrew.csv"



New-Item -ItemType Directory -Force "$stage/FourArt" | Out-Null
$art=Get-ChildItem "$root/dist/four-visual/payload/FourArt/*.png"
if ($art.Count -ne 21) {throw "Rebuild art first"}
$art | Copy-Item -Destination "$stage/FourArt"
Set-Content "$out/mode" $(if ($Probe) {"probe"} else {"release"})
