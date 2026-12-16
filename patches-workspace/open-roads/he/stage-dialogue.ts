import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import dialogue from "./dialogue.he.json" with { type: "json" };
import { applyDialogue } from "./dialogue-catalog.ts";
import shared from "./he.json" with { type: "json" };

if (!process.argv[2]) throw Error("Usage: node stage-dialogue.ts <game folder>");
const game = resolve(process.argv[2]);
const root = import.meta.dirname;
const preview = join(root, "preview/dialogue");
const cwd = join(preview, "open-roads/he");

const merged: Record<string, Record<string, string>> = structuredClone(shared);
for (const [table, rows] of Object.entries(dialogue)) {
  merged[table] ??= {};
  const terms = merged[table];
  for (const [id, value] of Object.entries(rows)) {
    if (Object.hasOwn(terms, id) && terms[id] !== value)
      throw Error(`Duplicate translation ${table}/${id}`);
    terms[id] = value;
  }
}

// Keep the shared asset build untouched while the dialogue preview handles SMS and prices.
const source = readFileSync(join(root, "build.ts"), "utf8");
const tokenizer = String.raw`line.match(/B-\)|:[()]|<3|\$?\d+(?:[:,\/]\d+)*|<\/?i>|[א-ת][\u0591-\u05bd\u05bf\u05c1\u05c2\u05c4\u05c5\u05c7]*|[?!]+|./gu)`;
const build = source
  .replace(/line\.match\(\/.*?\/gu\)/, () => tokenizer)
  .replace("const run = font.layout", "const run = regular.layout")
  .replace("const glyphs =", "const regular = font.getVariation({ wght: 400 });\nconst glyphs =");
if (!build.includes("regular.layout") || !build.includes(tokenizer))
  throw Error("Review font selection and tokenizer in build.ts");

mkdirSync(join(cwd, "preview"), { recursive: true });
const font = "sq6/he/fonts/NotoSansHebrew.ttf";
mkdirSync(join(preview, "sq6/he/fonts"), { recursive: true });
copyFileSync(join(root, "../..", font), join(preview, font));
for (const file of [
  "catalog.ts",
  "stage.ts",
  "inspect.ts",
  "FontHook.cs",
  "RenderingTests.cs",
  "Stage.cs",
  "Stage.csproj",
  "package.json",
]) {
  copyFileSync(join(root, file), join(cwd, file));
}
execFileSync(process.execPath, ["catalog.ts", game], { cwd, stdio: "inherit" });
applyDialogue(merged, join(cwd, "preview"));
writeFileSync(join(cwd, "he.json"), JSON.stringify(merged, null, 2));
writeFileSync(join(cwd, "build.ts"), build);

const options = { cwd, stdio: "inherit" } as const;
execFileSync(
  "dotnet",
  ["build", "Stage.csproj", "-p:NuGetAudit=false", "--verbosity", "quiet"],
  options
);
if (process.argv.includes("--audit")) {
  writeFileSync(
    join(cwd, "thin.ts"),
    build
      .replace("wght: 400", "wght: 100")
      .replace('root + "KitorHebrew.ttf"', '"preview/thin.ttf"')
  );
  mkdirSync(join(cwd, "preview/overlay/OpenRoads_Data"), { recursive: true });
  execFileSync(process.execPath, ["catalog.ts", game], options);
  execFileSync(process.execPath, ["thin.ts", game], options);
}
execFileSync(
  process.execPath,
  ["stage.ts", game, ...(process.argv.includes("--test") ? ["--test"] : [])],
  options
);
// opentype.js writes wall-clock timestamps. Normalize only the head table
// and its dependent checksums, leaving every glyph and advance untouched.
function stabilizeFont(path: string) {
  const bytes = readFileSync(path);
  function checksum(start: number, length: number) {
    let sum = 0;
    for (let i = start; i < start + length; i += 4) sum = (sum + bytes.readUInt32BE(i)) >>> 0;
    return sum;
  }
  for (let n = 0; n < bytes.readUInt16BE(4); n++) {
    const record = 12 + n * 16;
    if (bytes.toString("ascii", record, record + 4) !== "head") continue;
    const head = bytes.readUInt32BE(record + 8);
    const epoch = 2082844800n; // Unix epoch in the OpenType time base
    bytes.writeBigUInt64BE(epoch, head + 20);
    bytes.writeBigUInt64BE(epoch, head + 28);
    bytes.writeUInt32BE(0, head + 8);
    bytes.writeUInt32BE(checksum(head, bytes.readUInt32BE(record + 12)), record + 4);
    bytes.writeUInt32BE((0xb1b0afba - checksum(0, bytes.length)) >>> 0, head + 8);
    if (checksum(0, bytes.length) !== 0xb1b0afba) throw Error("Invalid font checksum");
    writeFileSync(path, bytes);
    return;
  }
  throw Error("Missing font header");
}
stabilizeFont(join(cwd, "preview/overlay/OpenRoads_Data/KitorHebrew.ttf"));
execFileSync(process.execPath, ["inspect.ts", game], options);
