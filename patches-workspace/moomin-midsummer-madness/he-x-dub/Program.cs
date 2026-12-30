using Mono.Cecil;
using Mono.Cecil.Cil;
var resolver = new DefaultAssemblyResolver();
resolver.AddSearchDirectory(args[0]);
var a = AssemblyDefinition.ReadAssembly(args[1], new ReaderParameters { AssemblyResolver = resolver });
var mod = a.MainModule;
var dm = mod.Types.Single(t => t.Name == "DialogueManager");
var helper = AssemblyDefinition.ReadAssembly(args[2]).MainModule.GetType("KitorVoice");
foreach (var (name, target) in new[] { ("HandleDialoguePrintStartDelayed", "Active"), ("HandleDialoguePhraseEnd", "Stop") })
{
    var method = dm.Methods.Single(m => m.Name == name);
    var il = method.Body.GetILProcessor();
    var first = method.Body.Instructions.First();
    il.InsertBefore(first, il.Create(OpCodes.Ldarg_1));
    il.InsertBefore(first, il.Create(OpCodes.Call, mod.ImportReference(helper.Methods.Single(m => m.Name == target && m.IsPublic))));
    il.InsertBefore(first, il.Create(OpCodes.Brfalse, first));
    il.InsertBefore(first, il.Create(OpCodes.Ret));
}

var sm = dm.NestedTypes.Single(t => t.Name.Contains("ShowNextPhrase"));
var move = sm.Methods.Single(m => m.Name == "MoveNext");
var point = move.Body.Instructions.Single(i => i.OpCode == OpCodes.Stfld && i.Operand is FieldReference f && f.Name == "CurrentPhrase").Next;
var proc = move.Body.GetILProcessor();
proc.InsertBefore(point, proc.Create(OpCodes.Ldarg_0));
proc.InsertBefore(point, proc.Create(OpCodes.Ldfld, sm.Fields.Single(f => f.Name == "context")));
proc.InsertBefore(point, proc.Create(OpCodes.Call, mod.ImportReference(helper.Methods.Single(m => m.Name == "Start"))));
proc.InsertBefore(point, proc.Create(OpCodes.Pop));
a.Write(args[3], new WriterParameters { Timestamp = 0, DeterministicMvid = true });
