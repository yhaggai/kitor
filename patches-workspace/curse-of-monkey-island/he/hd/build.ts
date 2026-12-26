import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { hydratePatchInputs } from "../../../../kitor/tools/hydrate_patch_inputs";

const [game, translated, destination] = process.argv.slice(2);
if (!game || !translated || !destination) {
  throw new Error("Usage: bun build.ts HD_GAME_DIRECTORY HEBREW_MONKEY3 NEW_OUTPUT_DIRECTORY");
}
const root = import.meta.dirname;
hydratePatchInputs(join(root, "../../../pajama/he/patch.json"));
const work = await mkdtemp(join(tmpdir(), "comi-hd-"));
const art = join(work, "art");
const rooms = join(work, "rooms");
const run = (script: string, ...args: string[]) =>
  execFileSync(process.execPath, [join(root, script + ".ts"), ...args], { stdio: "inherit" });
try {
  await mkdir(art);
  run("rooms", resolve(translated), rooms);
  run("chapters", resolve(game), rooms, art);
  run("menu", resolve(game), rooms, art);
  run("signs", resolve(game), art);
  run("labels", resolve(game), art);
  run("title", resolve(game), art);
  run("package-artwork", resolve(game), art, resolve(destination));
} finally {
  await rm(work, { recursive: true, force: true });
}
