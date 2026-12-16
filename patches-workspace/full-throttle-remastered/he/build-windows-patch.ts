import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { readEntry, withArchive } from "./archive.ts";

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: { bzip2: { type: "string", default: "bzip2" } },
});
if (positionals.length !== 4) {
  throw new Error(
    "Usage: bun build-windows-patch.ts FULL.DATA CLASSIC_PATCH CLASSIC_HEBREW.LA1 OUTPUT [--bzip2 PATH]"
  );
}
const [archive, classicPatch, classicHebrew, output] = positionals.map((path) => resolve(path));
mkdirSync(output);

function run(script: string, ...args: string[]) {
  const child = Bun.spawnSync([process.execPath, join(import.meta.dir, script), ...args], {
    stdout: "inherit",
    stderr: "inherit",
  });
  if (!child.success) throw new Error(`${script} failed with exit code ${child.exitCode}`);
}

const stock = join(output, "stock");
mkdirSync(stock);
const classicEnglish = join(stock, "ft.la1");
const speech = join(stock, "en.speech.info");
const ui = join(stock, "en.uitext.info");
withArchive(archive, (fd, index) => {
  const classic = [...index.entries()].filter(
    ([name]) => name === "ft.la1" || name.endsWith("/ft.la1")
  );
  if (classic.length !== 1)
    throw new Error(`Expected one classic ft.la1 in the archive, found ${classic.length}`);
  writeFileSync(classicEnglish, readEntry(fd, classic[0][1]));
  for (const [name, outputFile] of [
    ["en.speech.info", speech],
    ["en.uitext.info", ui],
  ]) {
    const entry = index.get(`localization/${name}`);
    if (!entry) throw new Error(`Missing native table ${name}`);
    writeFileSync(outputFile, readEntry(fd, entry));
  }
});

const fonts = join(output, "fonts");
run("build-fonts.ts", archive, fonts);
const metrics = join(fonts, "fonts", "ft_medmonkey_36.font");
const scenes = join(output, "cutscenes");
run(
  "build-cutscenes.ts",
  archive,
  classicPatch,
  scenes,
  "--native-speech",
  "--cinematic-font",
  metrics
);

const dialogue = join(output, "dialogue-candidates.csv");
const labels = join(output, "ui-candidates.csv");
run("recover-dialogue.ts", classicEnglish, classicHebrew, speech, dialogue);
run("recover-ui.ts", classicEnglish, classicHebrew, ui, labels);
const text = join(output, "native-text");
run(
  "build-native-text.ts",
  stock,
  dialogue,
  join(scenes, "localization", "en.speech.info"),
  text,
  "--ui-candidates",
  labels,
  "--cinematic-font",
  metrics,
  "--gameplay-font",
  metrics,
  "--commentary-font",
  metrics
);
run("verify-native-tables.ts", archive, text);

const exported = join(output, "stock-atlases");
const artwork = join(output, "edited-atlases");
const overrides = join(output, "menu-overrides");
run("ui-atlas.ts", archive, exported);
for (const script of [
  "menu-signs",
  "options-menu",
  "help-pages",
  "controls-menu",
  "saveload-menu",
  "bonus-menu",
  "bonus-submenus",
]) {
  run(`build-${script}.ts`, exported, artwork);
}
run("ui-atlas.ts", archive, overrides, "--edits", artwork);
run(
  "stage-local-package.ts",
  text,
  fonts,
  join(output, "staged"),
  "--archive",
  archive,
  "--ui-overrides",
  overrides,
  "--bzip2",
  values.bzip2,
  "--zip"
);
