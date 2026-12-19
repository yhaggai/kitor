import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import { extraArt, otherArt, pages, sceneArt } from "./artwork-text.ts";
import patch from "./patch.json" with { type: "json" };
import probe from "./rendering-probe.json" with { type: "json" };
import staticUI from "./static-ui.json" with { type: "json" };

test("both diaries and handwritten artwork have editable Hebrew without niqqud", () => {
  assert.equal(pages.filter((page) => !page.transparent).length, 10);
  assert.equal(pages.filter((page) => page.transparent).length, 9);
  assert.equal(extraArt.filter((page) => page.name.startsWith("doll_text")).length, 9);
  assert.equal(extraArt.filter((page) => page.name.startsWith("paper_page")).length, 7);
  const all = [...pages, ...otherArt, ...extraArt, ...sceneArt];
  for (const page of all) {
    for (const block of page.blocks) {
      assert.match(block[4], /[א-ת]/u, page.name);
      assert.doesNotMatch(
        block[4],
        /[\u0591-\u05bd\u05bf\u05c1\u05c2\u05c4\u05c5\u05c7]/u,
        page.name
      );
    }
  }
  assert.equal(all.length, 65);
});

test("all keyboard, mouse, gamepad, running, slingshot and rhythm tutorial prompts are translated", () => {
  const prompts = [
    "Move with WASD or DIRECTIONAL KEYS.",
    "Interact with E or SPACEBAR.",
    "Throw glitter with F.",
    "Click on LEFT MOUSE BUTTON to walk.",
    "Press on LEFT MOUSE BUTTON to interact.",
    "Click on Misfortune to throw glitter.",
    "Move LEFT STICK to walk.",
    "Press A to interact.",
    "Press Y to throw glitter.",
    "Hold SHIFT and move to run.",
    "DOUBLE-CLICK to run.",
    "Hold RT and move to run.",
    "Aim with MOUSE and shoot with LEFT MOUSE BUTTON.",
    "Aim with LEFT STICK and shoot with A.",
    "Aim with (UP, DOWN) or (W,S) and shoot with SPACE.",
    "Hit correct key and follow the rhythm!",
    "Move LEFT STICK to match direction and rhythm",
  ];
  const compiled = readFileSync(new URL("./payload/menu.tsv", import.meta.url), "utf8");
  for (const prompt of prompts) {
    assert.match(probe.menuLabels[prompt as keyof typeof probe.menuLabels], /[א-ת]/u);
    assert.ok(
      compiled.split("\n").some((row) => row.startsWith(prompt + "\t")),
      prompt
    );
  }
  assert.match(Object.values(staticUI)[0], /27581/);
  assert.ok(compiled.includes("Yesterday\\n\\nUrania_Orwell"));
});

test("both platform manifests include every localized artwork file with its SHA-256", () => {
  const names = readdirSync(new URL("./payload/art/", import.meta.url)).sort();
  assert.equal(names.length, 65);
  for (const platform of ["osx", "windows"] as const) {
    const files = patch.platforms[platform].files.filter((file) =>
      file.path.includes("/KitorHebrewProbe/art/")
    );
    assert.deepEqual(files.map((file) => file.path.split("/").at(-1)).sort(), names);
    for (const file of files) {
      const bytes = readFileSync(new URL(file.source.path, import.meta.url));
      assert.equal(createHash("sha256").update(bytes).digest("hex"), file.installed_sha256);
      assert.equal(file.operation, "create");
      assert.deepEqual([...bytes.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
    }
  }
});
