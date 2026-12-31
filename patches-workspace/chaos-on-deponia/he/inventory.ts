import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { lstat, readdir } from "node:fs/promises";
import { join } from "node:path";

const root = process.argv[2];
if (!root) throw Error("Expected Steam app_220740 depot directory");
const files = new Map<string, string>();
async function inventory(depot: string, dir = ""): Promise<number> {
  let bytes = 0;
  const base = join(root!, depot);
  for (const name of (await readdir(join(base, dir))).sort()) {
    const path = join(dir, name);
    const full = join(base, path);
    const stat = await lstat(full);
    if (stat.isDirectory()) {
      bytes += await inventory(depot, path);
      continue;
    }
    if (!stat.isFile() || files.has(path.toLowerCase()))
      throw Error("Unexpected or overlapping file " + path);
    const hash = createHash("sha256");
    for await (const chunk of createReadStream(full)) hash.update(chunk);
    files.set(path.toLowerCase(), hash.digest("hex") + "  " + join(depot, path));
    bytes += stat.size;
  }
  return bytes;
}

for (const [depot, expected] of [
  ["depot_220752", 41323456],
  ["depot_220751", 3176105998],
] as const) {
  const bytes = await inventory(depot);
  console.error(depot, bytes);
  if (bytes !== expected) throw Error("Unexpected depot size for Steam build 1499260");
}
console.log([...files.values()].join("\n"));
