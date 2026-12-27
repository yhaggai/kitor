import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "csv-parse/sync";
import { convertWwiseRiffToOgg, getPackedCodebooks } from "ww2ogg-ts";
import { fields, objects } from "../../truberbrook/he/unity.ts";

const [, , source, output, ...requested] = process.argv;
const bank = join(source, "StreamingAssets/Audio/GeneratedSoundBanks/Windows/English(US)");
const actors = new Map<string, string>(),
  clips = new Map<string, string>();
for (const line of readFileSync(join(bank, "global_voice.txt"), "utf8").split(/\r?\n/)) {
  const [, , name, , file, path] = line.split("\t");
  if (name?.startsWith("Play_")) actors.set(name, path.split("\\").at(-2)!);
  if (file?.endsWith(".wem")) clips.set("Play_" + name, file);
}
type Speech = { Caption: string; AudioEventName: string; speaker: number };
const rows: string[][] = parse(readFileSync(new URL("catalog.csv", import.meta.url)), {
  from_line: 2,
});
const keys = new Map(
  rows.map(([ids, scene, text]) => [JSON.stringify([scene, text]), ids.split(" ")[0]])
);
const results = new Map<string, object>();
mkdirSync(output, { recursive: true });
const codebooks = getPackedCodebooks("aoTuV_603");
for (const file of readdirSync(source)
  .filter((s) => /^sharedassets\d+\.assets$/.test(s))
  .sort()) {
  for (const { type, id, data } of objects(readFileSync(join(source, file)))) {
    if (type !== 49 || !data.includes('"SpeechToPlay"')) continue;
    const [scene, json] = fields(data, 0, 2);
    if (!json?.startsWith("{")) continue;
    // Only sanitize non-finite numeric literals outside strings in Unity JSON.
    const sanitized = json.replace(/"(?:[^"\\]|\\.)*"|\bNaN\b|-?\bInfinity\b/g, (token) =>
      token.startsWith('"') ? token : "null"
    );
    JSON.parse(sanitized, (_, value: unknown) => {
      if (value && typeof value === "object" && "AudioEventName" in value && "Caption" in value) {
        const { Caption, AudioEventName: event, speaker } = value as Speech;
        const key = keys.get(JSON.stringify([scene, Caption]));
        if (key && event) {
          const actor = actors.get(event),
            clip = clips.get(event);
          results.set(key + "/" + event, { key, scene, file, id, event, actor, speaker, clip });
          if (clip && actor && requested.includes(key)) {
            const { ogg } = convertWwiseRiffToOgg(readFileSync(join(bank, clip)), { codebooks });
            writeFileSync(join(output, key.replace(":", "-") + "-" + event + ".ogg"), ogg);
          }
        }
      }
      return value;
    });
  }
}
writeFileSync(join(output, "speech.json"), JSON.stringify([...results.values()], null, 2));
console.log(results.size, "scene and audio event pairs");
