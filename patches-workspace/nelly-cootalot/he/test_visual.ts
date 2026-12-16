import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import { root } from "./catalogRows";
const [dotnet,compiler] = process.argv.slice(2);
const runtime = execFileSync(dotnet,["--list-runtimes"],{encoding:"utf8"}).match(/^Microsoft.NETCore.App (9\.\d+\.\d+) \[(.*)\]/m);
assert(runtime,"Install .NET 9");
const [,version,dir] = runtime;
const dll = join(root,"stage/Order.dll");
const refs = ["System.Private.CoreLib","System.Runtime","System.Console","System.Text.RegularExpressions","System.Collections"];
execFileSync(dotnet,[compiler,"/nologo","/nostdlib","/out:"+dll,
  ...refs.map(name=>"/reference:"+join(dir,version,name+".dll")),"VisualOrder.cs","TestVisual.cs"],{cwd:root,stdio:"inherit"});
writeFileSync(join(root,"stage/Order.runtimeconfig.json"),JSON.stringify({runtimeOptions:{
  tfm:"net9.0",framework:{name:"Microsoft.NETCore.App",version}
}}));
const a="\ue012", b="\ue013";
const cases = [
  [a+b+"!", "!"+b+a],
  [a+" R!dx5pF2z.",".R!dx5pF2z "+a],
  [a+" (B-10) "+b,b+" (B-10) "+a],
  [a+" 30 "+b,b+" 30 "+a],
  [a+" <i>"+b,"<i>"+b+"</i> "+a],
  [a+"</i> "+b,b+" <i>"+a+"</i>"],
  ["<b>"+a+b+"</b>","<b>"+b+a+"</b>"],
  ["Continue","Continue"]
];
const result=execFileSync(dotnet,[dll,...cases.map(([s])=>s)],{encoding:"utf8"});
assert.deepEqual(result.trimEnd().split(/\r?\n/),cases.map(([,expected])=>expected));
console.log("8 visual order cases passed");
