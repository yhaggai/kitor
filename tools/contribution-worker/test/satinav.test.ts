import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { catalog } from "../src/catalogs";
import { apply } from "../src/csv";

test("Chains of Satinav keeps niqqud and ASS line-break tokens", async () => {
  const config = catalog("chains-of-satinav");
  const source = await readFile(new URL(`../../../${config.path}`, import.meta.url), "utf8");
  const pointed = "לְתַקֵּן אֶת הַכְּלוּב הַזֶּה";
  const changed = await apply(source, { "2:choice/1/D102/MC1/01/D102_m01_t01": pointed }, config);
  assert.ok(changed.includes(pointed));
  await assert.rejects(
    apply(source, { "2:choice/1/D102/MC1/01/D102_m01_t01": "לתקן את הכלוב" }, config),
    { status: 400 }
  );
  await assert.rejects(
    apply(
      source,
      {
        "2:video.vv004/eng/7": "לִקְרַאת הַמְּאֹרָע הַמְשַׂמֵּחַ קָרָא הַמֶּלֶךְ לְנַעֲרֵי אַנְדֶּרְגַסְט לְהִשְׁתַּתֵּף בְּתַחֲרוּת עַלִּיזָה.",
      },
      config
    ),
    { status: 400 }
  );
});
