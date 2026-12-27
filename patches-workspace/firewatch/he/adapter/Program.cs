using System.IO;
using System.Linq;
using Mono.Cecil;
using Mono.Cecil.Cil;

using var resolver = new DefaultAssemblyResolver();
resolver.AddSearchDirectory(args[0]);
using var game = ModuleDefinition.ReadModule(args[1], new ReaderParameters { AssemblyResolver = resolver, InMemory = true });
using var plugin = ModuleDefinition.ReadModule(args[2]);
var manager = game.Types.Single(t => t.Name == "vgLocalizationManager");
var load = manager.Methods.Single(m => m.Name == "LoadCurrentLocalizationFile");
var field = manager.Fields.Single(f => f.Name == "currentLanguage");
var setter = plugin.GetType("FirewatchHebrew.Artwork").Methods.Single(m => m.Name == "SetLanguage");
if (field.FieldType.FullName != "System.Int32" || load.IsStatic) throw new InvalidDataException();
var il = load.Body.GetILProcessor();
var start = load.Body.Instructions.First();
il.InsertBefore(start, il.Create(OpCodes.Ldarg_0));
il.InsertBefore(start, il.Create(OpCodes.Ldfld, field));
il.InsertBefore(start, il.Create(OpCodes.Call, game.ImportReference(setter)));

var hud = game.Types.Single(t => t.Name == "vgHudManager");
var display = hud.Methods.Single(m => m.Name == "DisplaySubtitle");
var caption = hud.Fields.Single(f => f.Name == "subtitleText");
var speaker = hud.Fields.Single(f => f.Name == "subtitleSpeakerName");
var apply = plugin.GetType("FirewatchHebrew.Subtitles").Methods.Single(m => m.Name == "Apply");
var done = display.Body.Instructions.Last();
if (done.OpCode != OpCodes.Ret || done.Previous.Operand is not MethodReference { Name: "set_text" })
    throw new InvalidDataException("Unexpected subtitle setter");
var layout = display.Body.GetILProcessor();
layout.InsertBefore(done, layout.Create(OpCodes.Ldarg_0));
layout.InsertBefore(done, layout.Create(OpCodes.Ldfld, caption));
layout.InsertBefore(done, layout.Create(OpCodes.Ldarg_0));
layout.InsertBefore(done, layout.Create(OpCodes.Ldfld, speaker));
layout.InsertBefore(done, layout.Create(OpCodes.Call, game.ImportReference(apply)));
game.Write(args[1], new WriterParameters { Timestamp = 0, DeterministicMvid = true });
