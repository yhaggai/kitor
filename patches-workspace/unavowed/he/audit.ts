import assert from "node:assert/strict";
import fs from "node:fs";
import ot from "opentype.js";
import { catalog } from "./catalog.ts";
import { choiceWidth, optionWidth } from "./choices.ts";
import { checkCredits, creditNames, isCredit } from "./credits.ts";
import { actionWidth, descriptionKeys, descriptionWidth } from "./descriptions.ts";
import { documentPanels, documentText, panelSpacing } from "./documents.ts";
import { checkDynamicChoices } from "./dynamic-choices.ts";
import { glyphOrder } from "./glyph-order.ts";
import { lookupKey, separateLabels } from "./labels.ts";
import { menu } from "./menu.ts";
import { checkMarks } from "./niqqud.ts";
import { checkReviewedNames } from "./reviewed-names.ts";
import { clusters } from "./rtl.ts";
import { checkScriptExclusions } from "./script-exclusions.ts";
import { measureSpeech, speechWidth } from "./subtitles.ts";

type Row = { id: string; kind: string; english: string };
const inventory: Row[] = fs
  .readFileSync("inventory.jsonl", "utf8")
  .trimEnd()
  .split("\n")
  .map((line) => JSON.parse(line));
const alphabet = glyphOrder();
const master = catalog(alphabet);
for (const [id, [, he]] of Object.entries(master)) checkMarks(id, he);
for (const [sprite, he] of menu) checkMarks(String(sprite), he);

function readTranslation(file: string) {
  const bytes = fs.readFileSync(file);
  assert.equal(bytes.toString("ascii", 0, 15), "AGSTranslation\0");
  assert.equal(bytes.readInt32LE(23), 156899796);
  const block = 23 + bytes.readUInt32LE(19);
  assert.equal(bytes.readInt32LE(block), 1);
  let pos = block + 8;
  const end = pos + bytes.readUInt32LE(block + 4);
  assert(end <= bytes.length);
  const key = Buffer.from("Avis Durgan");
  function read() {
    const size = bytes.readUInt32LE(pos);
    pos += 4;
    assert(pos + size <= end);
    const value = bytes.subarray(pos, pos + size).map((b, i) => b - key[i % key.length]!);
    pos += size;
    return value;
  }
  const decoder = new TextDecoder("utf-8", { fatal: true });
  const dictionary = new Map<string, string>();
  while (pos < end) {
    const en = Buffer.from(read()).toString("latin1");
    const encoded = decoder.decode(read());
    if (!en && !encoded) {
      assert.equal(pos, end);
      return dictionary;
    }
    assert(!dictionary.has(en), "Duplicate key " + en);
    const visual = encoded.replace(/[\ue000-\uf8ff]/gu, (ch) => {
      const glyph = alphabet[ch.charCodeAt(0) - 0xe000];
      assert(glyph, file + " unknown glyph for " + en);
      return glyph;
    });
    dictionary.set(en, visual);
  }
  throw Error("No dictionary terminator in " + file);
}

const pointed = readTranslation("Hebrew.tra");
const plain = readTranslation("HebrewPlain.tra");
assert.equal(pointed.size, plain.size);
for (const [en, visual] of pointed) {
  assert.equal(plain.get(en), visual.replace(/\p{M}/gu, ""), en);
}
const cue = (s: string) => s.match(/^&\d+ /u)?.[0];
const unmatched: Row[] = [];
let speech = 0;
for (const row of inventory) {
  const visual = pointed.get(lookupKey(row.id, row.english));
  if (visual === undefined) {
    unmatched.push(row);
    continue;
  }
  if (row.kind !== "speech") continue;
  assert(cue(row.english), row.id);
  assert.equal(cue(visual), cue(row.english), row.id);
  assert.equal(cue(plain.get(row.english)!), cue(row.english), row.id);
  speech++;
}
const markers = unmatched.filter((r) => r.kind === "speech");
for (const row of markers) assert(/^&\d+ (?:>+| *)$/u.test(row.english), row.id);
console.log({ entriesPerBuild: pointed.size, speech, markers: markers.length });
for (const kind of new Set(unmatched.map((row) => row.kind))) {
  const rows = unmatched.filter((row) => row.kind === kind);
  console.log(
    kind,
    rows.length,
    "unmatched occurrences,",
    new Set(rows.map((r) => r.english)).size,
    "unique"
  );
}
if (process.argv[2]) {
  for (const row of unmatched.filter((r) => r.kind === process.argv[2]))
    console.log(JSON.stringify(row));
}

// Simulate AGS substituting already translated fragments into a visual line.
// The ordinal owns its article because its vowel depends on the first letter.
const ordinals = [
  "first",
  "second",
  "third",
  "fourth",
  "fifth",
  "sixth",
  "seventh",
  "eighth",
  "ninth",
];
for (const dictionary of [pointed, plain]) {
  const lookup = (source: string) => {
    const value = dictionary.get(source);
    assert(value, source);
    return value;
  };
  const logical = (line: string) => clusters(line).reverse().join("");
  const template = lookup("The %s tooth looks a little loose.");
  const expected = [
    "הראשונה",
    "השניה",
    "השלישית",
    "הרביעית",
    "החמישית",
    "הששית",
    "השביעית",
    "השמינית",
    "התשיעית",
  ];
  for (const [i, source] of ordinals.entries()) {
    const ordinal = lookup(source);
    const full = logical(template.replace("%s", ordinal));
    assert.equal(full.replace(/\p{M}/gu, ""), "השן " + expected[i] + " נראית קצת רופפת.");
    if (dictionary === pointed) {
      assert.equal(full, "הַשֵּׁן " + logical(ordinal) + " נִרְאֵית קְצָת רוֹפֶפֶת.");
    }
  }
  const received = lookup("Item received: ") + lookup("Keycard");
  assert.equal(logical(received).replace(/\p{M}/gu, ""), "כרטיס גישה - פריט חדש");
}

checkCredits(inventory, new Set(Object.values(master).map(([en]) => en)));
const credits = inventory.filter((row) => isCredit(row.id));
for (const dictionary of [pointed, plain]) {
  for (const { english, id } of credits) {
    const text = dictionary.get(english);
    assert(text, id);
  }
}
console.log({ creditRows: credits.length, originalCreditKeys: creditNames.size });

// The 3.6.1 display tables supersede truncated legacy fields. Require every
// nonempty slot, including labels that are shared with dialogue or scripts.
for (const [kind, count] of [
  ["character", 95],
  ["item", 72],
] as const) {
  const labels = inventory.filter((r) => r.kind === kind);
  assert.equal(labels.length, count, kind);
  for (const { english, id } of labels) {
    for (const dictionary of [pointed, plain]) {
      const label = dictionary.get(english);
      assert(label && /[א-ת]/u.test(label), id);
      assert.deepEqual(label.match(/\d+/g), english.match(/\d+/g), id);
    }
  }
}

for (const [id, [prefix, alias]] of separateLabels) {
  for (const dictionary of [pointed, plain]) {
    const label = dictionary.get(alias);
    const caption = dictionary.get(prefix);
    assert(label && caption && label !== caption, id);
    assert.equal(
      clusters(label).reverse().join(""),
      dictionary === pointed ? master[id][1] : master[id][1].replace(/\p{M}/gu, ""),
      id
    );
  }
}

// Check the actual visual order of room labels, including mixed Latin text,
// numbering, parentheses and the distinct per-room caption aliases.
const roomRows = inventory.filter((r) => r.kind === "object" || r.kind === "hotspot");
assert.equal(roomRows.length, 940);
const byKey = new Map(Object.entries(master).map(([id, [en, he]]) => [lookupKey(id, en), he]));
const pendingLabels: Row[] = [];
for (const row of roomRows) {
  const key = lookupKey(row.id, row.english);
  const logical = byKey.get(key);
  if (!logical) {
    pendingLabels.push(row);
    continue;
  }
  for (const dictionary of [pointed, plain]) {
    const text = dictionary.get(key);
    assert(text, row.id);
    const restored = clusters(text)
      .reverse()
      .join("")
      .replace(/[()]/g, (c) => (c === "(" ? ")" : "("));
    assert.equal(
      restored,
      dictionary === pointed ? logical : logical.replace(/\p{M}/gu, ""),
      row.id
    );
  }
}
console.log({
  roomLabelsVerified: roomRows.length - pendingLabels.length,
  pendingLabels: pendingLabels.length,
});
assert.equal(pendingLabels.length, 0);

// Companion banter lives outside the numbered speech table. Include the
// shared replies and pause that have master entries from earlier scenes.
const banter = inventory.filter((row) => {
  const offset = Number(row.id.split(".")[2]);
  return row.id.startsWith("game28.dta.") && offset >= 6120846 && offset <= 6130238;
});
assert.equal(banter.length, 198);
for (const { id, english } of banter) {
  const logical = byKey.get(english);
  assert(logical, id);
  for (const dict of [pointed, plain]) {
    const visual = dict.get(english);
    assert(visual, id);
    const expected: string = dict === pointed ? logical : logical.replace(/\p{M}/gu, "");
    assert.equal(
      visual
        .split("[")
        .map((line) => clusters(line).reverse().join(""))
        .join(" "),
      expected,
      id
    );
  }
}

// Audit serialized UI text separately from button artwork. An image-only
// button may still display English even if its runtime text is empty.
type Control = Row & {
  width: number;
  height: number;
  name: string;
  sprites?: { normal: number; hover: number; pressed: number };
};
const controls: Control[] = JSON.parse(fs.readFileSync("gui-controls.json", "utf8"));
assert.equal(controls.length, 290);
const ui = { translated: 0, empty: 0, placeholder: 0, debug: 0, literal: 0 };
for (const { name, english, id, kind } of controls) {
  if (!english.trim()) {
    ui.empty++;
    continue;
  }
  const row = inventory.find((r) => r.id === id);
  assert(row && row.english === english && row.kind === kind, id);
  if (["New Button", "New Label", "Sampleg"].includes(english)) {
    ui.placeholder++;
  } else if (/debug|^pos|^lbl_tint/.test(name)) {
    ui.debug++;
  } else if (/^(?:[0-9#*X]|v0\.9\.0)$/.test(english)) {
    ui.literal++;
  } else {
    const text = byKey.get(english);
    assert(text, name);
    for (const dict of [pointed, plain]) {
      const visual = dict.get(english);
      assert(visual, name);
      const logical = visual
        .split("[")
        .map((line) =>
          clusters(line)
            .reverse()
            .join("")
            .replace(/[()]/g, (c) => (c === "(" ? ")" : "("))
        )
        .join("[");
      assert.equal(logical, dict === pointed ? text : text.replace(/\p{M}/gu, ""), name);
    }
    ui.translated++;
  }
}
console.log({ ui });

// Verify direct one-argument AGS calls from the original bytecode. Check both
// the argument preparation and CALLEXT AX before assigning a role to a key.
const sourceById = new Map(inventory.map((row) => [row.id, row.english]));
const calls = new Map([
  ["Game::DoOnceOnly^1", 0],
  ["cheevoSet", 0],
  ["thisDisplay", 0],
  ["Display", 0],
]);
for (const line of fs.readFileSync("script-uses.jsonl", "utf8").trim().split("\n")) {
  const { id, symbol, words, after } = JSON.parse(line);
  if (!calls.has(symbol)) continue;
  const argc = id === "game28.dta.4479032" ? 2 : 1;
  const setup = symbol === "Display" || symbol === "Game::DoOnceOnly^1" ? [] : [64, 3];
  assert.deepEqual(words, [...setup, 34, 3, 39, argc, 6, 3], id);
  assert.deepEqual(after, [33, 3], id);
  const en = sourceById.get(id);
  assert(en, id);
  for (const dictionary of [pointed, plain]) {
    if (symbol === "thisDisplay" || symbol === "Display")
      assert(/[א-ת]/u.test(dictionary.get(en) ?? ""), en);
    else assert(!dictionary.has(en), id + " internal identifier " + en);
  }
  calls.set(symbol, calls.get(symbol)! + 1);
}
assert.deepEqual([...calls.values()], [512, 73, 18, 9]);
console.log(Object.fromEntries(calls));

// Decode every compiled speech line independently of the break optimizer.
// The only extra delimiter allowed is a space converted to an AGS break.
const font = ot.loadSync("proof.otf");
for (let code = 0x05d0; code <= 0x05ea; code++) {
  const letter = String.fromCharCode(code);
  const glyph = font.charToGlyph(letter);
  assert(
    glyph.index && glyph.advanceWidth && glyph.path.commands.length,
    "Missing name glyph " + letter
  );
  assert.equal(
    glyph.index,
    font.charToGlyphIndex(String.fromCharCode(0xe000 + alphabet.indexOf(letter))),
    letter
  );
}
const measure = measureSpeech(
  font,
  new Map(alphabet.map((s, i) => [s, String.fromCharCode(0xe000 + i)]))
);
const { keys: descriptionSources, actions } = descriptionKeys(inventory);
const stripWidths = [];
const strip = JSON.parse(fs.readFileSync("gui-controls.json", "utf8")).find(
  (c: { name: string }) => c.name === "lblActionText"
);
assert(strip.width >= actionWidth && strip.height === 18);
let descriptionsChecked = 0,
  descriptionsWrapped = 0;
let wrapped = 0,
  maxLines = 0,
  widest = 0;
const mirror: Record<string, string> = { "(": ")", ")": "(", "<": ">", ">": "<" };
for (const [en, logical] of Object.values(master)) {
  const desc = descriptionSources.has(en);
  const prefix = cue(en) ?? "";
  if (!prefix && !desc) continue;
  const action = actions.has(en);
  if (desc) descriptionsChecked++;
  const original = logical.slice(prefix.length);
  const compiled = pointed.get(en)!.slice(prefix.length).split("[");
  if (compiled.length > original.split("[").length) {
    if (desc) descriptionsWrapped++;
    else wrapped++;
  }
  maxLines = Math.max(maxLines, compiled.length);
  for (const dict of [pointed, plain]) {
    const source = dict === pointed ? original : original.replace(/\p{M}/gu, "");
    const lines: string[] = dict.get(en)!.slice(prefix.length).split("[");
    let pos = 0;
    for (const [i, line] of lines.entries()) {
      if (i > 0) assert([" ", "["].includes(source[pos++]), en);
      const fragment = source.slice(pos, pos + line.length);
      assert(!fragment.includes("["), en);
      const margin = fragment.endsWith(" ".repeat(20)) ? " ".repeat(20) : "";
      const visual =
        clusters(fragment.slice(0, fragment.length - margin.length))
          .reverse()
          .map((c) => mirror[c] ?? c)
          .join("") + margin;
      assert.equal(line, visual, en);
      const width = desc ? descriptionWidth(line, measure) : measure(line);
      if (action) {
        assert.equal(lines.length, 1, en);
        stripWidths.push({ en, width, edition: dict === pointed ? "Hebrew" : "HebrewPlain" });
      }
      assert(width <= (action ? actionWidth : speechWidth), en + " " + width);
      widest = Math.max(widest, width);
      pos += line.length;
    }
    assert.equal(pos, source.length, en);
  }
}
assert(actions.has("Rows of top shelf liquor that you could never afford on a cop's salary."));
assert.equal(stripWidths.length, actions.size * 2);
fs.mkdirSync("evidence", { recursive: true });
fs.writeFileSync("evidence/action-widths.json", JSON.stringify(stripWidths, null, 2) + "\n");
console.log({ wrapped, maxLines, widest, descriptionsChecked, descriptionsWrapped });

// Compare compiled visual options with the logical source without consulting
// the editorial break table. A line boundary must replace an actual space or
// preserve an existing AGS delimiter. No tag may be split across lines.
const options = inventory.filter((r) => r.kind === "choice");
assert.equal(options.length, 2693);
const nameWidths: { id: string; edition: string; example: number; stress: number }[] = [];
const choiceReport = { translated: 0, numbers: 0, markers: 0, addedBreaks: 0, maxWidth: 0 };
for (const { id, english } of options) {
  const source = byKey.get(english);
  if (source === undefined) {
    if (/^\d+$/.test(english)) choiceReport.numbers++;
    else {
      assert(
        /^(?:<<<delorted! feel free to reuse!>>>|<deleted>|\[Delerted\]|blank|\[blank\]|<ambulence>|<hugh collapses(?: eli)?>|<interstitial>|\$HQMTGORIGIN|\[BLANK\]|\/\/(?:maze|ice|jungle|lava|cave)|<hacktastic>)$/.test(
          english
        ),
        id
      );
      choiceReport.markers++;
    }
    continue;
  }
  choiceReport.translated++;
  for (const dict of [pointed, plain]) {
    const text: string = dict === pointed ? source : source.replace(/\p{M}/gu, "");
    const lines: string[] = dict.get(english)!.split("[");
    if (english.includes("HERONAME")) {
      const widths = (oldName: string, newName: string) =>
        Math.max(
          ...lines.map((line) =>
            measure(line.replaceAll("$NEWHERONAME", newName).replaceAll("$HERONAME", oldName))
          )
        );
      const row = {
        id,
        edition: dict === pointed ? "Hebrew" : "HebrewPlain",
        example: widths("Alexandria Rose", "Jo-Anne"),
        stress: widths("W".repeat(12), "W".repeat(12)),
      };
      assert(Math.max(row.example, row.stress) <= choiceWidth, JSON.stringify(row));
      nameWidths.push(row);
    }
    if (dict === pointed) choiceReport.addedBreaks += lines.length - text.split("[").length;
    let pos = 0;
    for (const [i, visual] of lines.entries()) {
      if (i > 0) assert([" ", "["].includes(text[pos++]), id);
      const part = text.slice(pos, pos + visual.length);
      assert(!part.includes("["), id);
      assert.equal(
        visual,
        clusters(part)
          .reverse()
          .map((c) => mirror[c] ?? c)
          .join(""),
        id
      );
      const width = optionWidth(visual, measure);
      assert(width <= choiceWidth, id + " " + width);
      choiceReport.maxWidth = Math.max(choiceReport.maxWidth, width);
      pos += visual.length;
    }
    assert.equal(pos, text.length, id);
  }
}
assert(nameWidths.length >= 106);
fs.writeFileSync("evidence/name-widths.json", JSON.stringify(nameWidths, null, 2) + "\n");
console.log({ choiceReport, namedChoices: nameWidths.length / 2 });

// Assemble the actual decoded page fragments in script order. A shared
// visual line at a fragment boundary would swap the clauses in Hebrew.
const pageEvidence = [];
for (const { name, paths, width, height, size } of documentPanels(controls)) {
  const measurePanel = measureSpeech(
    ot.loadSync("proof.otf"),
    new Map(alphabet.map((s, i) => [s, String.fromCharCode(0xe000 + i)])),
    size
  );
  for (const path of paths) {
    const row = { name, path, width, height, size, widest: 0, lines: 0, estimatedHeight: 0 };
    for (const dictionary of [pointed, plain]) {
      let assembled = "";
      for (const n of path) {
        const id = "game28.dta." + n;
        const [en, logical] = master[id];
        const visual = dictionary.get(en);
        assert(visual, id);
        if (assembled)
          assert(assembled.endsWith("[") || visual.startsWith("["), id + " reversed join");
        const expected = documentText(
          n,
          dictionary === pointed ? logical : logical.replace(/\p{M}/gu, "")
        );
        let pos = 0;
        for (const [i, line] of visual.split("[").entries()) {
          if (i > 0) assert([" ", "["].includes(expected[pos++]), id);
          const fragment = expected.slice(pos, pos + line.length);
          assert.equal(
            line,
            clusters(fragment)
              .reverse()
              .map((c) => mirror[c] ?? c)
              .join(""),
            id
          );
          row.widest = Math.max(row.widest, measurePanel(line));
          pos += line.length;
        }
        assert.equal(pos, expected.length, id);
        assembled += visual;
      }
      row.lines = Math.max(row.lines, assembled.replace(/\[+$/, "").split("[").length);
    }
    row.estimatedHeight = row.lines * panelSpacing(size);
    assert(row.widest <= width - 18 && row.estimatedHeight <= height, JSON.stringify(row));
    pageEvidence.push(row);
  }
}
assert.equal(pageEvidence.length, 37);
fs.writeFileSync("evidence/document-layout.json", JSON.stringify(pageEvidence, null, 2) + "\n");
console.log({ documentPaths: pageEvidence.length });

const substitutions = {
  pointed: checkDynamicChoices(options, sourceById, byKey, pointed, false, measure),
  plain: checkDynamicChoices(options, sourceById, byKey, plain, true, measure),
};
assert.equal(substitutions.pointed.length, 24);
fs.writeFileSync("evidence/dynamic-choices.json", JSON.stringify(substitutions, null, 2) + "\n");
console.log({ dynamicOptions: substitutions.pointed.length });
console.log({ reviewedNames: checkReviewedNames(master, pointed, plain) });
console.log(checkScriptExclusions(inventory, unmatched));
