import { strict as assert } from "node:assert";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Bundle, digest, originalBundle } from "./compact";

const bytes = readFileSync(process.argv[2]);
assert.equal(digest(bytes), originalBundle, "Expected Steam build 20382796");
const stage = join(import.meta.dir, "stage");
const english = join(import.meta.dir, "english.tsv");
mkdirSync(stage, {recursive:true});
const cues: Record<string, [string, string]> = {};
let fonts = 0, tables = 0;
for (const asset of new Bundle(bytes).assets()) {
  if (asset.font) {
    writeFileSync(join(stage, asset.id + ".orig"), asset.content);
    fonts++;
  } else if (asset.name === "Dialogues4") {
    if (existsSync(english)) assert(readFileSync(english).equals(asset.content), "Unexpected game build");
    writeFileSync(english, asset.content);
    tables++;
  } else {
    assert(asset.name.endsWith("_sub"));
    asset.content.toString("utf8").split(/\r\n?|\n/).forEach((line, index) => {
      if (line.startsWith("Dialogue:")) cues[asset.id + "." + index] = [asset.name, line.split(",").slice(9).join(",")];
    });
  }
}
assert.equal(fonts, 12);
assert.equal(tables, 1);
assert.equal(Object.keys(cues).length, 885);
writeFileSync(join(stage, "commentary.json"), JSON.stringify(cues, null, 2));
console.log("Extracted 885 commentary cues, 12 fonts and Dialogues4");
