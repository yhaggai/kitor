import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { out } from "./staging.ts";

const original = process.argv[2];
assert(original, "Pass pristine macOS Contents/Resources");
// Reject stale candidates with sprite-backed speech or unused sprite ranges.
await import("./verify-font.ts");
const patch = JSON.parse(readFileSync("patch.json","utf8"));
const sha = (b:Buffer) => createHash("sha256").update(b).digest("hex");
const bzip = (input:Buffer) => execFileSync("bzip2",["-9c"],{input,maxBuffer:16<<20});
function integer(n:number) {
  const b = Buffer.alloc(8);
  b.writeBigInt64LE(BigInt(n));
  return b;
}
// One BSDIFF40 control triple copies the untouched prefix and appends the Lua extension.
function append(original:Buffer, installed:Buffer) {
  assert(installed.subarray(0,original.length).equals(original));
  const extra = installed.subarray(original.length);
  const control = bzip(Buffer.concat([integer(original.length),integer(extra.length),integer(0)]));
  const diff = bzip(Buffer.alloc(original.length));
  return Buffer.concat([Buffer.from("BSDIFF40"),integer(control.length),integer(diff.length),
    integer(installed.length),control,diff,bzip(extra)]);
}
{
  const folder = "font";
  const root = join(out,folder);
  const files = [];
  const names:string[] = [];
  for (const name of ["lua/io.lua","lua/voices_EN.lua","kitor-he/sprites.bin",
      "chaos-he/strings.json","chaos-he/rows.so"]) {
    const rel = "Deponia2.app/Contents/Resources/"+name;
    const base = patch.platforms.osx.files.find((f:{path:string})=>f.path===rel);
    const lua = name.startsWith("lua/");
    const input: Buffer = lua ? readFileSync(join(original,name)) : Buffer.alloc(0);
    if (lua) assert.equal(sha(input),base.original_sha256);
    const target = readFileSync(join(out,"candidate",name));
    const data = lua ? append(input,target) : target;
    const path = lua ? "delta/"+name+".bsdiff" : "payload/"+name;
    mkdirSync(dirname(join(root,path)),{recursive:true});
    writeFileSync(join(root,path),data);
    names.push(path);
    const installed = sha(target);
    if (lua) {
      const restored = join(out,"reopened-"+folder+"-"+name.slice(4));
      execFileSync("bspatch",[join(original,name),restored,join(root,path)]);
      assert.equal(sha(readFileSync(restored)),installed);
    } else assert.equal(sha(data),installed);
    files.push({path:rel,operation:lua?"modify":"create",original_sha256:base?.original_sha256,
      installed_sha256:installed,source:{kind:lua?"bsdiff":"copy",path,sha256:sha(data),input:lua?rel:undefined}});
  }
  const filename = folder+".zip";
  const manifest = {
    schema_version: 1, scummvm_id: patch.scummvm_id, language: patch.language,
    version: "0.1.1-local", filename, platforms: {osx:{files}}, release_revision: 1,
  };
  writeFileSync(join(root,"patch.json"),JSON.stringify(manifest,null,2)+"\n");
  const zip = join(out,filename);
  const archive = execFileSync("zip",["-Xq","-","patch.json",...names],{cwd:root,maxBuffer:96<<20});
  writeFileSync(zip,archive);
  execFileSync("unzip",["-tq",zip]);
  console.log(filename,statSync(zip).size,sha(archive));
}
