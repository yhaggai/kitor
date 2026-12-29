using System;
using System.IO;
using System.Linq;
using Mono.Cecil;
using Mono.Cecil.Cil;

class Patch
{
    static void Main(string[] args)
    {
        var resolver = new DefaultAssemblyResolver();
        resolver.AddSearchDirectory(Path.GetDirectoryName(args[0]));
        var game = ModuleDefinition.ReadModule(args[0], new ReaderParameters { AssemblyResolver = resolver });
        var runtime = ModuleDefinition.ReadModule(args[1]).GetType("FourHebrew");
        var init = game.GetType("AC.RuntimeLanguages").Methods.Single(m => m.Name=="TransferFromManager");
        init.Body.GetILProcessor().InsertBefore(init.Body.Instructions.First(),
            Instruction.Create(OpCodes.Call, game.ImportReference(runtime.Methods.Single(m => m.Name=="Register"))));
        var setter = game.ImportReference(runtime.Methods.Single(m => m.Name=="SetText"));
        int count = 0;
        foreach (var type in game.GetTypes())
        foreach (var method in type.Methods.Where(m => m.HasBody))
        foreach (var ins in method.Body.Instructions)
        {
            var target = ins.Operand as MethodReference;
            if (ins.OpCode != OpCodes.Callvirt || target == null || target.Name != "set_text") continue;
            if (target.DeclaringType.FullName != "TMPro.TMP_Text" && target.DeclaringType.FullName != "TMPro.TextMeshProUGUI") continue;
            ins.OpCode = OpCodes.Call;
            ins.Operand = setter;
            count++;
        }
        if (count == 0) throw new InvalidDataException("Missing TMP setters");
        game.Write(args[2]);
        using (var built = ModuleDefinition.ReadModule(args[2]))
        {
            var calls = built.GetTypes().SelectMany(t=>t.Methods).Where(m=>m.HasBody)
                .SelectMany(m=>m.Body.Instructions).Count(i=>i.Operand is MethodReference r && r.DeclaringType.FullName=="FourHebrew");
            if (calls != count+1) throw new InvalidDataException("Missing runtime hooks");
            Console.WriteLine("Verified registration and " + count + " TMP calls");
        }
    }
}
