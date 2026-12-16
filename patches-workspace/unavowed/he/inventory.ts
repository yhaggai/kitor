import { catalog as readMaster } from "./catalog.ts";
import { verifyObject } from "./object-review.ts";
import { scriptUses } from "./script-uses.ts";

const uses: ReturnType<typeof scriptUses> = [];

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import { homedir } from "node:os";
import { checkCredits, creditNames, isCredit } from "./credits.ts";
import {
  buttonArtwork,
  gameLabels,
  guiControls,
  lookupKey,
  roomLabels,
  separateLabels,
} from "./labels.ts";

const game =
  homedir() +
  "/Library/Application Support/Steam/steamapps/common/Unavowed/Unavowed.app/Contents/Resources/ac2game.dat";
const archive = fs.readFileSync(game);
assert.equal(
  createHash("sha256").update(archive).digest("hex"),
  "e21c5c4d9c10e8d7688ecdbfeea6c06b29878b6f4a0d2d435e5c82b485a9ec41"
);
const rows: { id: string; kind: string; english: string }[] = [];
function record(id: string, kind: string, bytes: Buffer) {
  const english = bytes.toString("latin1");
  if (english.trim()) rows.push({ id, kind, english });
}
let cursor = 32;
let rooms = 0;
for (let i = 0; i < archive.readUInt32LE(28); i++) {
  const end = archive.indexOf(0, cursor);
  const name = archive.toString("ascii", cursor, end);
  cursor = end + 18;
  if (!/^(game28\.dta|room\d+\.crm)$/i.test(name)) continue;
  const offset = Number(archive.readBigUInt64LE(end + 2));
  const data = archive.subarray(offset, offset + Number(archive.readBigUInt64LE(end + 10)));
  if (name === "game28.dta") {
    const gui = data.indexOf(Buffer.from("efbefeca", "hex"), 8000000);
    const count = data.readUInt32LE(0x70a);
    assert.equal(count, 232);
    for (let d = 0; d < count; d++) {
      const start = gui - (count - d) * 4696;
      const choices = data.readUInt32LE(start + 4688);
      assert(choices <= 30);
      for (let j = 0; j < choices; j++) {
        const p = start + 150 * j;
        record(
          `dialog.${d}.${j + 1}`,
          "choice",
          data.subarray(p, Math.min(p + 150, data.indexOf(0, p)))
        );
      }
    }
    const ext = gameLabels(data, record);
    const controls = guiControls(data, record);
    const artwork = buttonArtwork(archive, controls.controls);
    fs.writeFileSync("button-artwork.json", JSON.stringify(artwork, null, 2) + "\n");
    console.log({
      buttonSprites: artwork.length,
      references: artwork.reduce((n, a) => n + a.uses.length, 0),
    });
    fs.writeFileSync("gui-controls.json", JSON.stringify(controls.controls, null, 2) + "\n");
    for (const match of data.toString("latin1", gui, ext).matchAll(/[ -~]{2,}/g)) {
      if (
        /\.(?:ogg|wav|mp3|mid)$/i.test(match[0]) ||
        !/[a-zA-Z]/.test(match[0]) ||
        !/[ .?!]/.test(match[0])
      )
        continue;
      const p = gui + match.index;
      if (p >= controls.start && p < controls.end) continue;
      record("gui." + p, "review", data.subarray(p, p + match[0].length));
    }
  } else {
    rooms++;
    roomLabels(data, name, record);
    verifyObject(name, data);
  }
  let p = -1;
  for (;;) {
    p = data.indexOf("SCOM", p + 1);
    if (p < 0) break;
    if (data.readUInt32LE(p + 4) !== 90) continue;
    const start = p + 20 + data.readUInt32LE(p + 8) + 4 * data.readUInt32LE(p + 12);
    const stop = start + data.readUInt32LE(p + 16);
    assert(stop <= data.length);
    uses.push(...scriptUses(data, name, p, start, stop));
    for (let pos = start; pos < stop; ) {
      const next = data.indexOf(0, pos);
      assert(next >= pos && next < stop);
      const text = data.toString("latin1", pos, next);
      if (!text.startsWith("__NEWSCRIPTSTART_"))
        record(
          name + "." + pos,
          /^&\d+ /.test(text) ? "speech" : "script",
          data.subarray(pos, next)
        );
      pos = next + 1;
    }
  }
}
fs.writeFileSync("script-uses.jsonl", uses.map((u) => JSON.stringify(u)).join("\n") + "\n");
const catalog = readMaster();
const translated = new Set(Object.entries(catalog).map(([id, [en]]) => lookupKey(id, en)));
const unique = new Set(rows.map((r) => r.english));
const keys = new Set(rows.map((r) => lookupKey(r.id, r.english)));
for (const [, alias] of separateLabels.values()) assert(!unique.has(alias));
for (const key of translated) assert(keys.has(key), key);
checkCredits(rows, translated);
const stats = {
  rooms,
  occurrences: rows.length,
  unique: unique.size,
  translated: translated.size,
  originalCreditKeys: creditNames.size,
  originalCreditRows: rows.filter((r) => isCredit(r.id) && creditNames.has(r.english)).length,
  coveredOccurrences: rows.filter((r) => translated.has(lookupKey(r.id, r.english))).length,
  counts: Object.fromEntries(
    [
      "speech",
      "script",
      "choice",
      "review",
      "character",
      "item",
      "hotspot",
      "object",
      "button",
      "label",
    ].map((kind) => [kind, rows.filter((r) => r.kind === kind).length])
  ),
};
fs.writeFileSync("inventory.jsonl", rows.map((r) => JSON.stringify(r)).join("\n") + "\n");
fs.writeFileSync("coverage.json", JSON.stringify(stats, null, 2) + "\n");
console.log(stats);
