import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "csv-parse/sync";
import sharp from "sharp";
import type { Translation } from "./runtime-builder.ts";
import { verifyMovies } from "./verify-movies.ts";

const [original, inventory, catalog, output] = process.argv.slice(2);
assert(original && inventory && catalog && output);
const base = readFileSync(original);
assert.equal(
  createHash("sha256").update(base).digest("hex"),
  "5d5ac8fc3633c2f9f410cca11799b55b8b006f1f4dfa16d0842f44fe2f37f050"
);
const script = readFileSync(join(output, "voices_EN.lua"));
assert(script.subarray(0, base.length).equals(base));
const lua = script.subarray(base.length).toString();
const source: {
  key: string;
  english: string;
  sound: string;
  name: string;
  parent: string;
  field: string;
}[] = JSON.parse(readFileSync(inventory, "utf8"));
const rows: Translation[] = parse(readFileSync(catalog), { columns: true });
const drafts = new Map(rows.map((x) => [x.key, x]));
const expected: Record<string, string> = {};
const assets = join(output, "memoria-he");
const objects: Record<string, string> = {};
const unique = new Set<string>();

const required = new Set<string>();
for (const item of source) {
  const draft = drafts.get(item.key);
  if (!draft) continue;
  assert.equal(draft.english, item.english, item.key);
  const [, id, row] = item.key.split("/");
  assert(id && row);
  const object =
    !item.sound && ["251", "271"].includes(item.field) && !item.name.includes("sys_loca:");
  if (object) objects[item.parent] = id;
  if (item.name.includes("sys_loca:")) continue;
  if (["text/72209/539565", "text/74184/559799", "text/74185/559816"].includes(item.key)) {
    assert.equal(item.english, "Strafmaßnahme. Latrineschrubben.");
    continue;
  }
  expected[id] = row;
  unique.add(row + ".png");
  required.add(
    "[" +
      JSON.stringify(item.key) +
      "]={" +
      JSON.stringify(item.english) +
      "," +
      JSON.stringify(draft.hebrew) +
      "}"
  );
}
assert.equal(Object.keys(expected).length, 12808);
assert.equal(unique.size, 12803);
assert.equal(Object.keys(objects).length, 1523);
const panels: string[] = JSON.parse(readFileSync(join(output, "panels.json"), "utf8"));
assert.equal(panels.length, 141);
const panelImages = new Set(panels.map((id) => expected[id] + ".png"));
const embeddedPanels = [
  ...lua
    .split("local panels={")[1]!
    .split("}")[0]!
    .matchAll(/\["(\d+)"\]=true/g),
].map((m) => m[1]);
assert.deepEqual(embeddedPanels, panels);
assert.equal(panelImages.size, 141);
for (const id of panels) assert(expected[id], id);
assert.deepEqual(JSON.parse(readFileSync(join(output, "objects.json"), "utf8")), objects);
const linkedObjects = Object.fromEntries(
  [
    ...lua
      .split("local objects={")[1]!
      .split("}")[0]!
      .matchAll(/\["([06]:\d+)"\]="(\d+)"/g),
  ].map((m) => [m[1], m[2]])
);
assert.deepEqual(linkedObjects, objects);
assert.deepEqual(JSON.parse(readFileSync(join(output, "rows.json"), "utf8")), expected);
assert.deepEqual(JSON.parse(readFileSync(join(output, "renamed.json"), "utf8")), [
  "75600",
  "75625",
  "75626",
  "75627",
  "75652",
]);
for (const module of [
  "renderer/language.lua",
  "renderer/choices.lua",
  "renderer/events.lua",
  "renderer/localized.lua",
  "renderer/apply.lua",
  "traverse.lua",
]) {
  assert(lua.includes(readFileSync(module, "utf8")), module);
}
const events: Record<string, string> = JSON.parse(
  readFileSync(join(output, "events.json"), "utf8")
);
const used = new Set<string>();
const embedded = Object.fromEntries(
  [
    ...lua
      .split("local rows={")[1]!
      .split("}")[0]!
      .matchAll(/\["(\d+)"\]="(\d+)"/g),
  ].map((m) => [m[1], m[2]])
);
assert.deepEqual(embedded, events);
const bySlot = new Map(
  rows.filter((r) => r.key.startsWith("text/")).map((r) => [r.key.split("/")[2], r])
);
for (const item of source) {
  const [, id, slot] = item.key.split("/");
  if (!id || !slot || expected[id] !== slot) continue;
  const event =
    item.sound && !["75600", "75625", "75626", "75627"].includes(id)
      ? item.name.match(/^Id: (\d+)/)?.[1]
      : id;
  assert(event, item.key);
  const linked = events[event];
  assert(linked, item.key);
  assert.equal(bySlot.get(linked)?.hebrew, drafts.get(item.key)?.hebrew, item.key);
  assert.equal(bySlot.get(linked)?.english, item.english, item.key);
  used.add(event);
}
assert.equal(used.size, Object.keys(events).length);
const changes = lua.split("local changes={")[1]!.split("}\n")[0]!;
const entries = changes.split(/,(?=\["text\/\d+\/\d+"\]=)/);
assert.equal(entries.length, required.size);
for (const entry of entries) assert(required.delete(entry), entry);
const choiceMap: Record<string, { id: string; source: string }> = JSON.parse(
  readFileSync(join(output, "choices.json"), "utf8")
);
const images = new Set<string>();
const choiceLua = lua.split("local choices={")[1]!.split("}\n")[0]!;
for (const row of rows.filter((x) => x.key.startsWith("choice/") && x.english)) {
  const key = row.key.split("/").slice(2).join("/");
  const item = choiceMap[key];
  assert(item && item.source === row.english, key);
  assert.match(item.id, /^80\d{5}$/);
  images.add(item.id + ".png");
  assert(
    choiceLua.includes(
      "[" +
        JSON.stringify(key) +
        "]={" +
        JSON.stringify(item.id) +
        "," +
        JSON.stringify(item.source) +
        "}"
    ),
    key
  );
}
assert.equal(images.size, 486);
assert.equal(Object.keys(choiceMap).length, 486);
const localized: Record<string, { key: string; image: string; pair?: string }> = JSON.parse(
  readFileSync(join(output, "localized.json"), "utf8")
);
const dynamicImages = new Set<string>();
const dynamicLua = lua.split("local dynamic={")[1]!.split("}\n")[0]!;
for (const r of source) {
  const name = r.name.split("sys_loca: ")[1];
  if (!name || !r.english) continue;
  const item = localized[name];
  assert(item && item.key === r.key && drafts.has(r.key), r.key);
  assert.equal(item.image, String(6000000 + Number(r.key.split("/")[1])));
  dynamicImages.add(item.image + ".png");
  if (name.startsWith("sys_achievement_title_")) {
    assert.equal(item.pair, String(Number(item.image) + 100000));
    assert(localized[name.replace("_title_", "_desc_")]);
    dynamicImages.add(item.pair + ".png");
  } else assert.equal(item.pair, undefined);
  const entry =
    "[" +
    JSON.stringify(name) +
    "]={" +
    JSON.stringify(item.image) +
    "," +
    JSON.stringify(r.english) +
    "," +
    (item.pair ? JSON.stringify(item.pair) : "nil") +
    "}";
  assert(dynamicLua.includes(entry), name);
}
assert.equal(Object.keys(localized).length, 374);
assert.equal(dynamicImages.size, 405);
const mapping: Record<string, string> = JSON.parse(
  readFileSync(join(assets, "images.json"), "utf8")
);
const ids = [...unique, ...images, ...dynamicImages, "9999901.png", "9999902.png"];
assert.deepEqual(Object.keys(mapping).sort(), ids.map((n) => n.slice(0, -4)).sort());
const files = new Set(Object.values(mapping).map((id) => id + ".png"));
assert.deepEqual(
  readdirSync(assets).sort(),
  [...files, "images.json", "hebrew-movies.json", "rows.so"].sort()
);
const hashes = new Set<string>();
for (const id of ids) {
  const file = mapping[id.slice(0, -4)]!;
  assert.match(file, /^\d+$/);
  if (process.env.MEMORIA_REFERENCE)
    assert.deepEqual(
      readFileSync(join(assets, file + ".png")),
      readFileSync(join(process.env.MEMORIA_REFERENCE, id)),
      id
    );
}
const digest = createHash("sha256");
for (const name of readdirSync(assets).sort()) {
  const data = readFileSync(join(assets, name));
  if (["5221.png", "5228.png", "5235.png"].includes(name)) {
    const { width } = await sharp(data).metadata();
    assert(width && 1160 - width >= 790, "settings checkbox overlap " + name);
  }
  digest.update(name).update(createHash("sha256").update(data).digest());
  if (name === "images.json") continue;
  if (name === "hebrew-movies.json") {
    const media = process.env.MEMORIA_MOVIES;
    assert(media);
    const verified = verifyMovies(
      media,
      Object.keys(JSON.parse(readFileSync(join(media, "report.json"), "utf8"))).sort()
    );
    assert.deepEqual(JSON.parse(data.toString()), verified);
    continue;
  }
  if (name === "rows.so") {
    assert.equal(data.readUInt32LE(), 0xfeedfacf);
    continue;
  }
  const hash = createHash("sha256").update(data).digest("hex");
  assert(!hashes.has(hash), name);
  hashes.add(hash);
  const { info } = await sharp(data).raw().toBuffer({ resolveWithObject: true });
  assert(
    info.channels === 4 &&
      (name === "371863.png"
        ? info.width <= 1528 && info.height <= 12008
        : panelImages.has(name)
          ? info.width <= 928 && info.height <= 968
          : dynamicImages.has(name)
            ? info.width <= 800 && info.height < 430
            : images.has(name)
              ? info.width <= 1350 && info.height <= 64
              : info.width <= 1288 && info.height <= 168),
    name
  );
}
console.log(entries.length, unique.size, images.size, dynamicImages.size, digest.digest("hex"));
