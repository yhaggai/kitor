param(
    [Parameter(Mandatory=$true)][string]$Stage,
    [Parameter(Mandatory=$true)][string]$OriginalGame,
    [Parameter(Mandatory=$true)][string]$CecilPath
)
$ErrorActionPreference='Stop'
$stage=(Resolve-Path -LiteralPath $Stage).Path
$original=(Resolve-Path -LiteralPath $OriginalGame).Path
if($stage -eq $original){throw 'Use a separate staged game copy'}
$managed=Join-Path $stage 'AShortHike_Data/Managed'
$source=Join-Path $original 'AShortHike_Data/Managed'
$runtime=$PSScriptRoot
$compiler='C:/Windows/Microsoft.NET/Framework64/v4.0.30319/csc.exe'
$refs=Get-ChildItem -LiteralPath $managed -Filter '*.dll' | Where-Object { $_.Name -match '^UnityEngine|^Unity.TextMeshPro|^Assembly-CSharp.dll$|^netstandard.dll$' } | ForEach-Object { '/reference:'+$_.FullName }
& $compiler /nologo /target:library "/out:$managed\HikeRenderProbe.dll" $refs "$runtime\HikeHebrewFull.cs" "$runtime\Encode.generated.cs"
if($LASTEXITCODE -ne 0){throw 'Runtime compilation failed'}
Add-Type -Path $CecilPath
$resolver=[Mono.Cecil.DefaultAssemblyResolver]::new()
$resolver.AddSearchDirectory($managed)
$reader=[Mono.Cecil.ReaderParameters]::new()
$reader.AssemblyResolver=$resolver
$assembly=[Mono.Cecil.AssemblyDefinition]::ReadAssembly("$source/Assembly-CSharp.dll",$reader)
$helper=[Mono.Cecil.AssemblyDefinition]::ReadAssembly("$managed/HikeRenderProbe.dll",$reader)
$type=$helper.MainModule.Types | Where-Object Name -eq HikeRenderProbe
$boot=$assembly.MainModule.ImportReference(($type.Methods | Where-Object Name -eq Boot))
$menu=$assembly.MainModule.ImportReference(($type.Methods | Where-Object Name -eq ApplyMenu))
$dialogue=$assembly.MainModule.ImportReference(($type.Methods | Where-Object Name -eq PrepareDialogue))
$translator=$assembly.MainModule.Types | Where-Object Name -eq TextTranslator
$awake=$translator.Methods | Where-Object Name -eq Awake
$il=$awake.Body.GetILProcessor()
$il.InsertBefore($awake.Body.Instructions[0],$il.Create([Mono.Cecil.Cil.OpCodes]::Call,$boot))
$update=$translator.Methods | Where-Object Name -eq UpdateTranslation
$il=$update.Body.GetILProcessor()
foreach($ret in @($update.Body.Instructions | Where-Object OpCode -eq ([Mono.Cecil.Cil.OpCodes]::Ret))) {
 $ret.OpCode=[Mono.Cecil.Cil.OpCodes]::Ldarg_0
 $call=$il.Create([Mono.Cecil.Cil.OpCodes]::Call,$menu)
 $il.InsertAfter($ret,$call)
 $il.InsertAfter($call,$il.Create([Mono.Cecil.Cil.OpCodes]::Ret))
}
$reset=($assembly.MainModule.Types | Where-Object Name -eq TextBoxContent).Methods | Where-Object Name -eq Reset
$il=$reset.Body.GetILProcessor();$first=$reset.Body.Instructions[0]
$il.InsertBefore($first,$il.Create([Mono.Cecil.Cil.OpCodes]::Ldarg_0))
$il.InsertBefore($first,$il.Create([Mono.Cecil.Cil.OpCodes]::Ldarg_1))
$il.InsertBefore($first,$il.Create([Mono.Cecil.Cil.OpCodes]::Call,$dialogue))
$il.InsertBefore($first,$il.Create([Mono.Cecil.Cil.OpCodes]::Starg_S,$reset.Parameters[0]))
$assembly.Write("$managed/Assembly-CSharp.dll")
$assembly.Dispose();$helper.Dispose()
Write-Output 'Patched staged boot, menu update and dialogue reset hooks.'
