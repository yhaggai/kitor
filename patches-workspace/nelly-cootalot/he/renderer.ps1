param([string]$Game,[string]$Stage,[string]$Cecil,[string]$Dotnet,[string]$Compiler)
$ErrorActionPreference='Stop'
Add-Type -Path $Cecil
$managed="$Game/Nelly_Data/Managed"
$target="$Stage/Nelly_Data/Managed"
$refs='mscorlib','System','System.Core','UnityEngine.CoreModule','UnityEngine.UI','UnityEngine.TextRenderingModule','UnityEngine.UIModule','netstandard' | ForEach-Object {"/reference:$managed/$_.dll"}
& $Dotnet $Compiler /nologo /nostdlib /target:library "/out:$target/NellyHebrew.dll" @refs "$PSScriptRoot/NellyHebrew.cs" "$PSScriptRoot/VisualOrder.cs"
if ($LASTEXITCODE) {throw 'Compilation failed'}
$ui=[Mono.Cecil.AssemblyDefinition]::ReadAssembly("$managed/UnityEngine.UI.dll")
$helper=[Mono.Cecil.AssemblyDefinition]::ReadAssembly("$target/NellyHebrew.dll")
$render=($helper.MainModule.GetType('NellyHebrew').Methods | Where-Object Name -eq Render)
$hook=$ui.MainModule.ImportReference($render)
$method=$ui.MainModule.GetType('UnityEngine.UI.Text').Methods | Where-Object Name -eq OnPopulateMesh
$call=$method.Body.Instructions | Where-Object {$_.Operand.FullName -eq 'System.String UnityEngine.UI.Text::get_text()'}
if (@($call).Count -ne 1) {throw 'Unexpected text renderer'}
$call.OpCode=[Mono.Cecil.Cil.OpCodes]::Call
$call.Operand=$hook
$measure=$ui.MainModule.ImportReference(($helper.MainModule.GetType("NellyHebrew").Methods | Where-Object Name -eq Measure))
foreach ($layout in $ui.MainModule.GetType("UnityEngine.UI.Text").Methods | Where-Object Name -match "^get_preferred(Width|Height)$") {
    $read=$layout.Body.Instructions | Where-Object {$_.Operand.FullName -eq "System.String UnityEngine.UI.Text::m_Text"}
    $read.OpCode=[Mono.Cecil.Cil.OpCodes]::Call
    $read.Operand=$measure
}
$ui.Write("$target/UnityEngine.UI.dll")
$assembly=[Mono.Cecil.AssemblyDefinition]::ReadAssembly("$managed/Assembly-CSharp.dll")
$display=($assembly.MainModule.Types | Where-Object Name -eq CommentaryController).Methods | Where-Object Name -eq DisplayText
$getBytes=$display.Body.Instructions | Where-Object {$_.Operand.FullName -eq "System.Byte[] UnityEngine.TextAsset::get_bytes()"}
if (@($getBytes).Count -ne 1) {throw "Unexpected commentary renderer"}
$getBytes.OpCode=[Mono.Cecil.Cil.OpCodes]::Call
$getBytes.Operand=$assembly.MainModule.ImportReference(($helper.MainModule.GetType("NellyHebrew").Methods | Where-Object Name -eq Commentary))
$assembly.Write("$target/Assembly-CSharp.dll")
$assembly.Dispose()
$helper.Dispose()
$ui.Dispose()
Copy-Item "$PSScriptRoot/stage/labels.tsv" "$Stage/Nelly_Data/labels.tsv"
$map=Get-Content "$PSScriptRoot/stage/clusters.json" -Raw -Encoding utf8 | ConvertFrom-Json -AsHashtable
$map.GetEnumerator() | ForEach-Object { $_.Key + [char]9 + $_.Value } | Set-Content "$Stage/Nelly_Data/clusters.tsv" -Encoding utf8
