using ILRepacking;
using Mono.Cecil;
using Mono.Cecil.Cil;

// Merge into the existing assembly so installation and rollback still touch five files.
var managed = args[0];
var merged = Path.Combine(Path.GetDirectoryName(args[2])!, "Assembly-CSharp.dll");
new ILRepack(new RepackOptions
{
    InputAssemblies = [args[1], "helper/bin/Release/net9.0/Reveal.dll"],
    OutputFile = merged,
    SearchDirectories = [managed],
    DebugInfo = false
}).Repack();

using var resolver = new DefaultAssemblyResolver();
resolver.AddSearchDirectory(managed);
using var assembly = AssemblyDefinition.ReadAssembly(merged, new ReaderParameters { AssemblyResolver = resolver });
var module = assembly.MainModule;
var show = module.GetType("HebrewReveal").Methods.Single(m => m.Name == "Show");
foreach (var (type, expected) in new[] {
    ("_Project.Scripts.DialogueSystem.SpeechBubble", 4),
    ("Moomin.UI.JournalEntryObject", 2)
})
{
    var calls = module.GetTypes()
        .Where(t => t.FullName == type || t.FullName.StartsWith(type + "/"))
        .SelectMany(t => t.Methods).Where(m => m.HasBody)
        .SelectMany(m => m.Body.Instructions)
        .Where(i => i.OpCode == OpCodes.Callvirt && i.Operand is MethodReference method &&
            method.FullName == "System.Void TMPro.TMP_Text::set_maxVisibleCharacters(System.Int32)")
        .ToArray();
    if (calls.Length != expected)
        throw new InvalidDataException($"Unexpected reveal sites for {type}: {calls.Length}");
    foreach (var call in calls)
    {
        call.OpCode = OpCodes.Call;
        call.Operand = show;
    }
}
var manager = module.GetTypes().Single(t => t.Name == "DialogueManager");
var tick = manager.Methods.Single(m => m.Name == "Tick");
tick.Body.GetILProcessor().InsertBefore(tick.Body.Instructions[0],
    Instruction.Create(OpCodes.Call, module.GetType("KitorArt").Methods.Single(m => m.Name == "Tick")));
if (module.Resources.Count(r => r.Name.StartsWith("KitorArt.")) != 11)
    throw new InvalidDataException("Missing embedded artwork");
assembly.Write(args[2], new WriterParameters { Timestamp = 0, DeterministicMvid = true });
