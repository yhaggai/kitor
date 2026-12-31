import { createHash } from "node:crypto";
import { constants, createReadStream } from "node:fs";
import { copyFile, mkdir, mkdtemp, readFile, stat, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";

const [root, manifest, parent] = process.argv.slice(2);
if (!root || !manifest || !parent) throw Error("Expected depot root, inventory and staging parent");
const stage = await mkdtemp(join(resolve(parent), "stage-"));
for (const row of (await readFile(manifest, "utf8")).trimEnd().split("\n")) {
  const match = /^([a-f0-9]{64}) {2}(depot_22075[12])\/(Deponia2\.app\/.+)$/.exec(row);
  if (!match || row.split("/").includes("..")) throw Error("Invalid inventory row");
  const [, digest, depot, path] = match;
  const src = join(root, depot!, path!);
  const dst = join(stage, path!);
  if (!(await stat(src)).isFile()) throw Error(src);
  await mkdir(dirname(dst), { recursive: true });
  await copyFile(src, dst, constants.COPYFILE_FICLONE | constants.COPYFILE_EXCL);
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(dst)) hash.update(chunk);
  if (hash.digest("hex") !== digest) throw Error(dst);
}
const config = join(stage, "Deponia2.app/Contents/Resources/config.ini");
const original = await readFile(config, "utf8");
if (!original.includes("FULLSCREEN = yes")) throw Error("Unexpected config");
await writeFile(config, original.replace("FULLSCREEN = yes", "FULLSCREEN = no"));
console.log(stage);
