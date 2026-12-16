using Mono.Cecil;
using Mono.Cecil.Cil;

using var resolver = new DefaultAssemblyResolver();
resolver.AddSearchDirectory(Path.GetDirectoryName(Path.GetFullPath(args[0])));
var options = new ReaderParameters { AssemblyResolver = resolver };
using var tmp = ModuleDefinition.ReadModule(args[0], options);
using var hook = ModuleDefinition.ReadModule(args[1], options);
var register = hook.GetType("OpenRoadsHebrew").Methods.Single(m => m.Name == "Register");
MethodDefinition Parse(ModuleDefinition module) =>
    module.GetType("TMPro.TMP_Text").Methods.Single(m => m.Name == "ParseInputText");
var body = Parse(tmp).Body;
var start = body.Instructions.First();
body.GetILProcessor().InsertBefore(start, Instruction.Create(OpCodes.Ldarg_0));
body.GetILProcessor().InsertBefore(start,
    Instruction.Create(OpCodes.Call, tmp.ImportReference(register)));
// A same-size call keeps existing branch offsets intact. Only the two
// geometry cutoffs in the supported UGUI build need the Hebrew limit.
var geometry = hook.GetType("OpenRoadsHebrew").Methods.Single(m => m.Name == "GeometryLimit");
var generate = tmp.GetType("TMPro.TextMeshProUGUI").Methods.Single(m => m.Name == "GenerateTextMesh");
var limits = generate.Body.Instructions.Where(i => i.OpCode == OpCodes.Ldfld &&
    i.Operand is FieldReference field && field.Name == "m_maxVisibleCharacters" &&
    i.Next.OpCode == OpCodes.Bge).ToArray();
if (limits.Length != 2) throw new InvalidDataException("Unexpected TMP geometry checks");
foreach (var limit in limits)
{
    limit.OpCode = OpCodes.Call;
    limit.Operand = tmp.ImportReference(geometry);
}
tmp.Write(args[2]);
using var check = ModuleDefinition.ReadModule(args[2], options);
var first = Parse(check).Body.Instructions.First().Next;
if (first.OpCode != OpCodes.Call || ((MethodReference)first.Operand).FullName != register.FullName)
    throw new InvalidDataException("Failed to verify Hebrew registration");
