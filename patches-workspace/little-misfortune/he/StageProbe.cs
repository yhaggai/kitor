using Mono.Cecil;
using Mono.Cecil.Cil;

using var resolver = new DefaultAssemblyResolver();
resolver.AddSearchDirectory(Path.GetDirectoryName(Path.GetFullPath(args[0]))!);
using var game = ModuleDefinition.ReadModule(args[0], new ReaderParameters { AssemblyResolver = resolver });
using var probe = ModuleDefinition.ReadModule(args[1]);
var helper = probe.GetType("LittleMisfortuneHebrewMenu");
var index = game.ImportReference(helper.Fields.Single(f => f.Name == "Index"));
var lastIndex = game.ImportReference(helper.Fields.Single(f => f.Name == "PlainIndex"));
MethodReference Hook(string name) => game.ImportReference(helper.Methods.Single(m => m.Name == name));
MethodDefinition Method(string type, string name) =>
    game.GetType(type).Methods.Single(m => m.Name == name);
void Prefix(MethodDefinition method, params Instruction[] instructions)
{
    var il = method.Body.GetILProcessor();
    var first = method.Body.Instructions[0];
    foreach (var instruction in instructions) il.InsertBefore(first, instruction);
}

var awake = Method("AC.RuntimeLanguages", "OnAwake");
var registration = awake.Body.GetILProcessor();
var end = awake.Body.Instructions.Single(i => i.OpCode == OpCodes.Ret);
foreach (var field in new[] { "languages", "languageIsRightToLeft" })
{
    registration.InsertBefore(end, Instruction.Create(OpCodes.Ldarg_0));
    registration.InsertBefore(end, Instruction.Create(OpCodes.Ldfld, awake.DeclaringType.Fields.Single(f => f.Name == field)));
}
registration.InsertBefore(end, Instruction.Create(OpCodes.Call, Hook("Register")));

var increment = Method("Slider_Languages", "Increment");
var upper = increment.Body.Instructions.Single(i => i.OpCode == OpCodes.Ldc_I4_7);
upper.OpCode = OpCodes.Ldsfld;
upper.Operand = lastIndex;
if (upper.Next.OpCode != OpCodes.Blt_S) throw new InvalidOperationException("Unexpected language slider branch.");
upper.Next.OpCode = OpCodes.Ble_S;

var lower = Method("Slider_Languages", "Decrement").Body.Instructions.Single(i => i.OpCode == OpCodes.Ldc_I4_6);
lower.OpCode = OpCodes.Ldsfld;
lower.Operand = lastIndex;

var translate = Method("AC.RuntimeLanguages", "GetTranslation");
Prefix(translate,
    Instruction.Create(OpCodes.Ldarg_3),
    Instruction.Create(OpCodes.Call, Hook("IsHebrew")),
    Instruction.Create(OpCodes.Brfalse_S, translate.Body.Instructions[0]),
    Instruction.Create(OpCodes.Ldarg_0),
    Instruction.Create(OpCodes.Ldarg_1),
    Instruction.Create(OpCodes.Ldarg_2),
    Instruction.Create(OpCodes.Ldc_I4_0),
    Instruction.Create(OpCodes.Call, translate),
    Instruction.Create(OpCodes.Ldarg_2),
    Instruction.Create(OpCodes.Ldarg_3),
    Instruction.Create(OpCodes.Call, Hook("Translate")),
    Instruction.Create(OpCodes.Ret));

var loadAudio = Method("AC.RuntimeLanguages", "LoadAssetBundle");
Prefix(loadAudio,
    Instruction.Create(OpCodes.Ldarg_1),
    Instruction.Create(OpCodes.Call, Hook("IsHebrew")),
    Instruction.Create(OpCodes.Brfalse_S, loadAudio.Body.Instructions[0]),
    Instruction.Create(OpCodes.Ldc_I4_0),
    Instruction.Create(OpCodes.Starg_S, loadAudio.Parameters[0]));

var optionsLanguage = Method("AC.Options", "GetLanguage");
var imageTranslator = Method("ImageTranslator", "UpdateImageSprite");
Prefix(imageTranslator,
    Instruction.Create(OpCodes.Ldarg_0),
    Instruction.Create(OpCodes.Ldfld, imageTranslator.DeclaringType.Fields.Single(f => f.Name == "_image")),
    Instruction.Create(OpCodes.Ldarg_0),
    Instruction.Create(OpCodes.Ldfld, imageTranslator.DeclaringType.Fields.Single(f => f.Name == "_translatedImages")),
    Instruction.Create(OpCodes.Call, optionsLanguage),
    Instruction.Create(OpCodes.Call, Hook("TranslateImage")),
    Instruction.Create(OpCodes.Brfalse_S, imageTranslator.Body.Instructions[0]),
    Instruction.Create(OpCodes.Ret));
// The tutorial uses a serialized array of original-language GameObjects.
var tutorial = Method("TutorialLanguages", "OnEnable");
var tutorialLookup = tutorial.Body.Instructions.Single(i =>
    i.Operand is MethodReference method && method.FullName == optionsLanguage.FullName);
var tutorialIndex = tutorialLookup.Next;
if (tutorialIndex.OpCode != OpCodes.Ldelem_Ref)
    throw new InvalidOperationException("Unexpected tutorial language lookup.");
var tutorialIl = tutorial.Body.GetILProcessor();
tutorialIl.InsertBefore(tutorialIndex, Instruction.Create(OpCodes.Dup));
tutorialIl.InsertBefore(tutorialIndex, Instruction.Create(OpCodes.Call, Hook("IsHebrew")));
tutorialIl.InsertBefore(tutorialIndex, Instruction.Create(OpCodes.Brfalse_S, tutorialIndex));
tutorialIl.InsertBefore(tutorialIndex, Instruction.Create(OpCodes.Pop));
tutorialIl.InsertBefore(tutorialIndex, Instruction.Create(OpCodes.Ldc_I4_0));
var activateTutorial = tutorial.Body.Instructions.Single(i =>
    i.Operand is MethodReference method && method.FullName == "System.Void UnityEngine.GameObject::SetActive(System.Boolean)");
tutorialIl.InsertAfter(tutorialIndex, Instruction.Create(OpCodes.Dup));
var tutorialLanguage = Instruction.Create(OpCodes.Call, optionsLanguage);
tutorialIl.InsertAfter(activateTutorial, tutorialLanguage);
tutorialIl.InsertAfter(tutorialLanguage, Instruction.Create(OpCodes.Call, Hook("TranslateTutorial")));

var update = Method("AC.StateHandler", "Update");
Prefix(update,
    Instruction.Create(OpCodes.Call, optionsLanguage),
    Instruction.Create(OpCodes.Call, Hook("RefreshMenu")));
var optionsStart = Method("AC.Options", "OnStart");
var loadPrefs = optionsStart.Body.Instructions.Single(i =>
    i.Operand is MethodReference method && method.Name == "LoadPrefs");
var optionsIl = optionsStart.Body.GetILProcessor();
var resume = loadPrefs.Next;
foreach (var instruction in new[] {
    Instruction.Create(OpCodes.Call, Hook("AutoSelect")),
    Instruction.Create(OpCodes.Brfalse_S, resume),
    Instruction.Create(OpCodes.Call, Hook("StartupLanguage")),
    Instruction.Create(OpCodes.Call, Method("AC.Options", "SetLanguage"))
}) optionsIl.InsertBefore(resume, instruction);
var savePrefs = Method("AC.Options", "SavePrefs");
Prefix(savePrefs,
    Instruction.Create(OpCodes.Call, optionsLanguage),
    Instruction.Create(OpCodes.Call, Hook("IsHebrew")),
    Instruction.Create(OpCodes.Brfalse_S, savePrefs.Body.Instructions[0]),
    Instruction.Create(OpCodes.Ret));

IEnumerable<TypeDefinition> Flatten(IEnumerable<TypeDefinition> types) =>
    types.SelectMany(t => new[] { t }.Concat(Flatten(t.NestedTypes)));
int replaced = 0;
foreach (var method in Flatten(game.Types).SelectMany(t => t.Methods).Where(m => m.HasBody))
{
    foreach (var instruction in method.Body.Instructions)
    {
        if (instruction.Operand is not MethodReference called ||
            called.FullName != "System.Void TMPro.TMP_Text::set_text(System.String)") continue;
        instruction.OpCode = OpCodes.Call;
        instruction.Operand = Hook("SetText");
        replaced++;
    }
}
if (replaced == 0) throw new InvalidOperationException("No TMP text assignments were found.");
game.Write(args[2]);
Console.WriteLine($"Staged Hebrew selection and wrapped {replaced} TMP text assignments.");
