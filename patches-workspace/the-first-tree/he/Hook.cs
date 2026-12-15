// Generic managed entry-point linker. No game strings or localization data.
using System;
using System.Linq;
using Mono.Cecil;
using Mono.Cecil.Cil;
class Hook {
 static void Main(string[] args) {
  var resolver=new DefaultAssemblyResolver();
  resolver.AddSearchDirectory(System.IO.Path.GetDirectoryName(args[0]));
  var module=ModuleDefinition.ReadModule(args[0],new ReaderParameters{AssemblyResolver=resolver});
  var extension=ModuleDefinition.ReadModule(args[1]);
  foreach(var spec in args.Skip(3)) {
   var s=spec.Split(':');
   var method=module.GetType(s[0]).Methods.Single(x=>x.Name==s[1]);
   var target=extension.GetType(s[2]).Methods.Single(x=>x.Name==s[3]);
   var il=method.Body.GetILProcessor();
   var start=method.Body.Instructions[0];
   foreach(var param in target.Parameters) {
    int index=param.Index;
    if(index==0)il.InsertBefore(start,il.Create(OpCodes.Ldarg_0));
    else throw new NotSupportedException();
   }
   il.InsertBefore(start,il.Create(OpCodes.Call,module.ImportReference(target)));
   if(target.ReturnType.FullName=="System.Boolean"){
    il.InsertBefore(start,il.Create(OpCodes.Brfalse,start));
    il.InsertBefore(start,il.Create(OpCodes.Ret));
   }
  }
  module.Write(args[2],new WriterParameters{Timestamp=0,DeterministicMvid=true});
 }
}
