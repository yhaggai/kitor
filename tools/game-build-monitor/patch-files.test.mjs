import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { patchFiles } from "./patch-files.mjs";

test("Space Quest II compares hashed originals and checks for collisions at new destinations", async () => {
  const originals = ["VOL.0", "VOL.1", "VOL.2", "LOGDIR", "PICDIR", "SNDDIR", "VIEWDIR", "OBJECT", "WORDS.TOK"];
  const created = ["VOL.3", "VOL.4", "WORDS.TOK.EXTENDED", "agi-font-dos.bin"];
  for (const [store, platform, root] of [
    ["steam", "windows", "2016_SpaceQuestCollection/sq2/"],
    ["steam", "osx", "2016_SpaceQuestCollection/sq2/"],
    ["gog", "windows", undefined],
  ]) {
    assert.deepEqual(
      await patchFiles({ store, gameId: "sq2" }, { platform, language: "he", patchVersion: "1.0-kitor2" }),
      { originals, created, root },
    );
  }
});

test("Space Quest IV compares Steam CD inputs for the published download", async () => {
  const plan = JSON.parse(await readFile(new URL("../../patches-workspace/sq4/he/patch.json", import.meta.url), "utf8"));
  for (const platform of ["windows", "osx"]) {
    const baseline = { platform, language: "he", patchVersion: "0.1.1-download1" };
    assert.deepEqual(await patchFiles({ store: "steam", gameId: "sq4" }, baseline), {
      originals: ["RESOURCE.MAP", "RESOURCE.000"],
      created: plan.files.map(({ path }) => path),
      root: "2016_SpaceQuestCollection/sq4/",
    });
    await assert.rejects(
      patchFiles({ store: "gog", gameId: "sq4" }, baseline),
      /inputs without recorded original hashes/,
    );
  }
});

test("Space Quest I still uses its Steam collection path", async () => {
  const baseline = { platform: "windows", language: "he", patchVersion: "1.0-kitor1" };
  const steam = await patchFiles({ store: "steam", gameId: "sq1" }, baseline);
  const gog = await patchFiles({ store: "gog", gameId: "sq1" }, baseline);
  assert.equal(steam.root, "2016_SpaceQuestCollection/sq1/");
  assert.deepEqual(gog, { ...steam, root: undefined });
});
