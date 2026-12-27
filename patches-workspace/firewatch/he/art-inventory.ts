import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { encode, fields, objects } from "../../truberbrook/he/unity.ts";

const [, , source, output] = process.argv;
mkdirSync(output, { recursive: true });
const inventory = [];
for (const file of readdirSync(source)
  .filter((name) => /\.assets$|^level\d+$/.test(name))
  .sort()) {
  const raw = readFileSync(join(source, file));
  for (const { type, id, data } of objects(raw)) {
    if (type !== 28) continue;
    const [name] = fields(data, 0, 1);
    const offset = encode(name).length + 8;
    const width = data.readUInt32LE(offset);
    const height = data.readUInt32LE(offset + 4);
    const format = data.readUInt32LE(offset + 12);
    const candidate =
      /doc_|note|letter|docum|paper|postcard|flyer|poster|sign|map|journal|intro|prologue|title|report|book|manual|checklist|form_|newspaper|clipboard|permit|brochure|logbook|memo|folder|drawing|file_|typewriter|transcript|advert|warning|notice|logo|envelope|index_|calendar|bulletinboard|cacheboxstencil|cardboardbox|commentaryboard|cassettes|teenshirt|sprucebcard|vistacard|food|beercan|fireextinguisher|toolbox|audiotourkioskcard|elevatorlightpanel|scoutfence|magazine|bottle|caseofbeer|walkietalkie|badge|cigarettebox|supplybox|brianfolder|keychain|switch|tome_|truckdashboard|binoculars/i.test(
        name
      );
    const entry = { file, id, name, width, height, format, candidate };
    inventory.push(entry);
    if (!candidate) continue;
    const basename = file + "-" + id;
    writeFileSync(join(output, basename + ".texture"), data);
    const stream = data.lastIndexOf(Buffer.from(".resS"));
    if (stream < 0) continue;
    const resource = file + ".resS";
    const pos = data.lastIndexOf(resource);
    if (pos < 12 || data.readUInt32LE(pos - 4) !== resource.length) throw Error(basename);
    const start = data.readUInt32LE(pos - 12);
    const length = data.readUInt32LE(pos - 8);
    const bytes = readFileSync(join(source, resource)).subarray(start, start + length);
    if (bytes.length !== length) throw Error(basename);
    writeFileSync(join(output, basename + ".pixels"), bytes);
    Object.assign(entry, {
      start,
      length,
      sha256: createHash("sha256").update(bytes).digest("hex"),
    });
  }
}
writeFileSync(join(output, "inventory.json"), JSON.stringify(inventory, null, 2));
console.log(inventory.length, inventory.filter((item) => item.candidate).length);
