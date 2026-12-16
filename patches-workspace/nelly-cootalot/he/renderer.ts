import { readFileSync, writeFileSync, copyFileSync } from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { root } from "./catalogRows";

export const digest = (data: Uint8Array) => new Bun.CryptoHasher("sha256").update(data).digest("hex");

// The managed hooks are fixed for the pinned Unity build. Reuse Kitor's verified
// recipes so subtitle changes never require redistributing game assemblies.
function hook(managed: string, target: string, name: string) {
  const recipe = JSON.parse(readFileSync(join(root,"recipes",name+".json"),"utf8"));
  const input = readFileSync(join(managed,name));
  assert.equal(digest(input),recipe.input_sha256,name);
  const chunks = recipe.operations.map((op: {hex?:string;offset:number;length:number}) =>
    op.hex !== undefined ? Buffer.from(op.hex,"hex") : input.subarray(op.offset,op.offset+op.length));
  const output = Buffer.concat(chunks);
  const files = JSON.parse(readFileSync(join(root,"patch.windows.candidate.json"),"utf8")).platforms.windows.files;
  assert.equal(digest(output),files.find((f:{path:string})=>f.path==="Nelly_Data/Managed/"+name).installed_sha256);
  writeFileSync(join(target,name),output);
}

export function compileRenderer(stage:string,dotnet:string,compiler:string,qa=false) {
  const target = join(stage,"Nelly_Data/Managed");
  const refs = ["mscorlib","System","System.Core","UnityEngine.CoreModule","UnityEngine.UI",
    "UnityEngine.TextRenderingModule","UnityEngine.UIModule","netstandard"];
  execFileSync(dotnet,[compiler,"/nologo","/nostdlib","/deterministic","/target:library",
    "/out:"+join(target,"NellyHebrew.dll"),...refs.map(name=>"/reference:"+join(target,name+".dll")),
    "NellyHebrew.cs","VisualOrder.cs",...(qa?["/define:CATALOG_QA","TestCatalog.cs"]:[])],{cwd:root,stdio:"inherit"});
}

export function renderer(game:string,stage:string,dotnet:string,compiler:string) {
  const data = join(stage,"Nelly_Data");
  compileRenderer(stage,dotnet,compiler);
  for (const name of ["Assembly-CSharp.dll","UnityEngine.UI.dll"])
    hook(join(game,"Nelly_Data/Managed"),join(data,"Managed"),name);
  copyFileSync(join(root,"stage/labels.tsv"),join(data,"labels.tsv"));
  const map = JSON.parse(readFileSync(join(root,"stage/clusters.json"),"utf8"));
  writeFileSync(join(data,"clusters.tsv"),Object.entries(map).map(([k,v])=>k+"\t"+v+"\r\n").join(""));
}
