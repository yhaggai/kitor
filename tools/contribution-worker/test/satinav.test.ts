import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { catalog } from "../src/catalogs";
import { apply } from "../src/csv";

test("Chains of Satinav keeps niqqud, ASS breaks, token order, and single-line video text", async () => {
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
  const numbered = source
    .split(/\r?\n/)
    .find((line) => line.startsWith("text/25684,"))
    ?.match(/^text\/25684,"(?:[^"]|"")*","((?:[^"]|"")*)"$/)?.[1];
  assert.ok(numbered);
  const swapped = numbered.replace("1.", "TMP.").replace("2.", "1.").replace("TMP.", "2.");
  await assert.rejects(apply(source, { "2:text/25684": swapped }, config), { status: 400 });
  await assert.rejects(apply(source, { "2:video.vv004/eng/1": "כָּךְ\nנִרְאֶה" }, config), {
    status: 400,
  });
});
