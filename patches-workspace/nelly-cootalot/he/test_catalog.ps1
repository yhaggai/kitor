param([string]$Stage,[string]$Dotnet,[string]$Compiler)
$ErrorActionPreference='Stop'
$m="$Stage/Nelly_Data/Managed"
$refs='mscorlib','System','System.Core','UnityEngine.CoreModule','UnityEngine.UI','UnityEngine.TextRenderingModule','UnityEngine.UIModule','netstandard' | ForEach-Object {"/reference:$m/$_.dll"}
$src=Get-Content "$PSScriptRoot/NellyHebrew.cs" -Raw
$src.Replace("string logical=Measure(label);","TestCatalog.Run(label); string logical=Measure(label);") | Set-Content "$PSScriptRoot/stage/Probe.cs"
Get-ChildItem "$PSScriptRoot/*.tsv" -Exclude english.tsv | ForEach-Object { Get-Content $_.FullName } | Where-Object { $_ -match "\t\s*\S" } | Set-Content "$Stage/Nelly_Data/catalogQA.tsv"
& $Dotnet $Compiler /nologo /nostdlib /target:library "/out:$m/NellyHebrew.dll" @refs "$PSScriptRoot/stage/Probe.cs" "$PSScriptRoot/VisualOrder.cs" "$PSScriptRoot/TestCatalog.cs"
if($LASTEXITCODE){throw "QA compilation failed"}
