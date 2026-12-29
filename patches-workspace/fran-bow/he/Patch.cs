using System;
using System.IO;
using System.Linq;
using Mono.Cecil;
using Mono.Cecil.Cil;

class Patch
{
    static ModuleDefinition game, runtime;

    static MethodDefinition Method(string type, string name)
    {
        return game.GetType(type).Methods.Single(m => m.Name == name);
    }

    static Instruction Call(string name)
    {
        var method = runtime.GetType("FranHebrew").Methods.Single(m => m.Name == name);
        return Instruction.Create(OpCodes.Call, game.ImportReference(method));
    }

    static void Prepend(MethodDefinition method, params Instruction[] instructions)
    {
        var il = method.Body.GetILProcessor();
        var first = method.Body.Instructions.First();
        foreach (var instruction in instructions) il.InsertBefore(first, instruction);
    }

    static void Main(string[] args)
    {
        var resolver = new DefaultAssemblyResolver();
        resolver.AddSearchDirectory(Path.GetDirectoryName(args[0]));
        game = ModuleDefinition.ReadModule(args[0], new ReaderParameters { AssemblyResolver = resolver });
        runtime = ModuleDefinition.ReadModule(args[1]);
        Prepend(Method("AC.RuntimeLanguages", "TransferFromManager"), Call("Register"));
        Prepend(Method("MenuSideChoices","OnEnable"), Instruction.Create(OpCodes.Ldarg_0), Call("FirstLaunch"));
        Prepend(Method("TranslationChoice","Start"), Instruction.Create(OpCodes.Ldarg_0), Call("TranslateScene"));
        if (runtime.GetType("FranHebrew").Methods.Any(m => m.Name == "ApplyAsset"))
        {
            var update = Method("TranslateableSprite", "UpdateSprite");
            if (update.IsStatic || update.ReturnType.MetadataType != MetadataType.Void)
                throw new InvalidDataException("Unexpected sprite update signature");
            var exits = update.Body.Instructions.Where(i => i.OpCode == OpCodes.Ret).ToArray();
            if (exits.Length == 0) throw new InvalidDataException("Missing sprite update exit");
            var spriteIL = update.Body.GetILProcessor();
            foreach (var exit in exits)
            {
                // Branches targeting the original return must also run the overlay.
                exit.OpCode = OpCodes.Ldarg_0;
                var apply = Call("ApplyAsset");
                spriteIL.InsertAfter(exit, apply);
                spriteIL.InsertAfter(apply, Instruction.Create(OpCodes.Ret));
            }
        }
        var init = Method("OptionsMenu","SetSlidersAndStuff");
        Prepend(init, Instruction.Create(OpCodes.Ldarg_0), Call("AddChoice"));
        // The stock menu folds language 6 into choice 0. Convert the actual
        // language when storing the value, after that stock comparison.
        var store = init.Body.Instructions.SkipWhile(i => i.OpCode != OpCodes.Ldfld || ((FieldReference)i.Operand).Name != "languageDropdown").First(i => i.OpCode == OpCodes.Stfld &&
            ((FieldReference)i.Operand).FullName == "System.Int32 MenuSideChoices::value");
        var il = init.Body.GetILProcessor();
        // Keep branches targeting the store aligned with the conversion.
        var field = (FieldReference)store.Operand;
        store.OpCode = OpCodes.Call;
        store.Operand = Call("ToChoice").Operand;
        il.InsertAfter(store, Instruction.Create(OpCodes.Stfld, field));
        var select = Method("OptionsMenu", "SetLanguage");
        Prepend(select, Instruction.Create(OpCodes.Ldarg_1), Call("FromChoice"),
            Instruction.Create(OpCodes.Starg_S, select.Parameters[0]));
        foreach (var method in game.GetTypes().SelectMany(t => t.Methods).Where(m => m.HasBody))
        {
            foreach (var instruction in method.Body.Instructions)
            {
                var called = instruction.Operand as MethodReference;
                if (called == null || called.Name != "set_text" ||
                    called.DeclaringType.FullName != "TMPro.TMP_Text") continue;
                instruction.OpCode = OpCodes.Call;
                instruction.Operand = Call("SetLabel").Operand;
            }
        }
        // The original word probe interprets niqqud height changes as line breaks.
        // Let TMP wrap Hebrew itself while retaining the stock stroke timing.
        var iterator = game.GetType("ThoughtsText").NestedTypes.Single(t => t.Name.StartsWith("<_DoAnimateText>"));
        var input = iterator.Fields.Single(f => f.Name == "inText");
        var move = iterator.Methods.Single(m => m.Name == "MoveNext");
        var probe = move.Body.Instructions.First(i => i.Operand is MethodReference &&
            ((MethodReference)i.Operand).Name == "IsWhiteSpace");
        var edit = move.Body.GetILProcessor();
        edit.InsertBefore(probe, Instruction.Create(OpCodes.Ldarg_0));
        edit.InsertBefore(probe, Instruction.Create(OpCodes.Ldfld, input));
        probe.Operand = Call("NeedsWordProbe").Operand;
        game.Write(args[2]);
    }
}
