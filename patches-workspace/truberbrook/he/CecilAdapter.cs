using System;
using System.Linq;
using Mono.Cecil;
using Mono.Cecil.Cil;

namespace BuildInterop {
 public sealed class Editor {
  readonly ModuleDefinition target, library;
  public Editor(string file, string lib) {
   var resolver=new DefaultAssemblyResolver(); resolver.AddSearchDirectory(System.IO.Path.GetDirectoryName(file));
   target=ModuleDefinition.ReadModule(file,new ReaderParameters{AssemblyResolver=resolver});
   library=ModuleDefinition.ReadModule(lib);
  }
  MethodDefinition Find(string type,string name) {
   return target.GetType(type).Methods.Single(m=>m.Name==name);
  }
  MethodReference Import(string type,string name) {
   var method=library.GetType(type).Methods.Single(m=>m.Name==name && m.IsStatic);
   return target.ImportReference(method);
  }
  public string[] Instructions(string type,string name) {
   return Find(type,name).Body.Instructions.Select(i=>i.ToString()).ToArray();
  }
  public void Replace(string type,string name,int index,string libType,string func) {
   var op=Find(type,name).Body.Instructions[index];
   op.OpCode=OpCodes.Call;
   op.Operand=Import(libType,func);
  }
  public void Prefix(string type,string name,string libType,string func,bool instance) {
   var method=Find(type,name);
   var il=method.Body.GetILProcessor();
   var start=method.Body.Instructions.First();
   if(instance)il.InsertBefore(start,il.Create(OpCodes.Ldarg_0));
   il.InsertBefore(start,il.Create(OpCodes.Call,Import(libType,func)));
  }
  public void Write(string file) { target.Write(file); }
 }
}
