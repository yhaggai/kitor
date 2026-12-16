import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { dir } from "./unity.ts";

const home = homedir();
const root = process.env.DOTNET_ROOT ?? home + "/.asdf/installs/dotnet/9.0.100";
process.env.DOTNET_ROOT = root;
const dotnet = root + "/dotnet";
const cecil = home + "/.nuget/packages/mono.cecil/0.11.6/lib/netstandard2.0/Mono.Cecil.dll";
export const managed = dir + "Managed/";
export const game = managed + "Assembly-CSharp.dll";
for (const [file, expected] of [
  [cecil, "831dca77470d85cb6ffbea3072daa7a3df5b7c9fcfd9c3f43674a9be99d4bfcf"],
  [game, "3ba4d1a8169a9176bca2433605e5b42cf42f7b30252c0abad5a823997f659b5e"],
] as const)
  if (createHash("sha256").update(readFileSync(file)).digest("hex") !== expected)
    throw Error("Unexpected build " + file);
export const temp = mkdtempSync("/private/tmp/truber-build-");
export function compile(src: string, out: string, refs: string[]) {
  execFileSync(
    dotnet,
    [
      root + "/sdk/9.0.100/Roslyn/bincore/csc.dll",
      "-nologo",
      "-target:library",
      "-deterministic",
      "-optimize",
      "-nostdlib",
      "-out:" + out,
      ...refs.map((f) => "-r:" + f),
      src,
    ],
    { stdio: "inherit" }
  );
}
interface Editor {
  Instructions(type: string, name: string): string[];
  Replace(type: string, name: string, index: number, libType: string, func: string): void;
  Prefix(type: string, name: string, libType: string, func: string, instance: boolean): void;
  Write(file: string): void;
}
const net: {
  load(file: string): void;
  BuildInterop: { Editor: new (file: string, lib: string) => Editor };
} = createRequire(import.meta.url)("node-api-dotnet/net9.0");
const refs = root + "/packs/Microsoft.NETCore.App.Ref/9.0.0/ref/net9.0/";
copyFileSync(cecil, temp + "/Mono.Cecil.dll");
compile("CecilAdapter.cs", temp + "/Interop.dll", [
  cecil,
  ...readdirSync(refs)
    .filter((n) => n.endsWith(".dll"))
    .map((n) => refs + n),
]);
net.load(temp + "/Mono.Cecil.dll");
net.load(temp + "/Interop.dll");
export const EditorClass = net.BuildInterop.Editor;
