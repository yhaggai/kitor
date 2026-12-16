import { join, resolve, relative, isAbsolute } from "node:path";
import { cpSync, existsSync, realpathSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { root } from "./catalogRows";
import { digest, renderer } from "./renderer";

const [source, destination, dotnet="dotnet", compiler] = process.argv.slice(2);
assert(source && destination && compiler,"bun build.ts GAME NEW_STAGE DOTNET CSC_DLL");
const game = realpathSync(source), stage = resolve(destination);
const rel = relative(game,stage);
assert(!existsSync(stage) && (isAbsolute(rel)||rel.startsWith("..\\" )||rel.startsWith("../")), "Use a new directory outside the game");
const bundle = join(game,"Nelly_Data/data.unity3d");
const files = JSON.parse(readFileSync(join(root,"patch.windows.candidate.json"),"utf8")).platforms.windows.files;
for (const file of files) {
  const path = join(game,file.path);
  if (file.operation === "modify") assert.equal(digest(readFileSync(path)),file.original_sha256,path);
  else assert(!existsSync(path),"Expected a pristine installation: "+path);
}
const run = (...args:string[])=>execFileSync(process.execPath,args,{cwd:root,stdio:"inherit"});
run("extract.ts",bundle);
run("catalog.ts");
run("fonts.ts");
run("audit_fonts.ts");
run("test","./localization.test.ts");
run("test_visual.ts",dotnet,compiler);
cpSync(game,stage,{recursive:true,errorOnExist:true,force:false});
renderer(game,stage,dotnet,compiler);
run("bundle.ts",bundle,join(stage,"Nelly_Data/data.unity3d"));
