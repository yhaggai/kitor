import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { out } from "./staging.ts";

function load(file: string) {
  const rows = readFileSync(join(out, file + ".tsv"), "utf8")
    .trimEnd()
    .split("\n")
    .map((s) => s.split("\t"));
  assert.equal(rows.at(-1)?.[1], "true");
  return rows;
}
const actorAliases: Record<string, string> = {
  "5052_2_rufus": "5055_2_rufus",
  "4017_Rufus_Lolli": "4016_rufus_sitzmachen",
  "5005_delphin_dompteur_(Toni)": "5005_Toni",
};
const fonts = new Map(
  load("font-map")
    .filter((r) => r[0] === "actor")
    .map((r) => [r[1], r])
);
assert.equal(fonts.size, 166);
export const speechStyles = new Map<number, { role: string; style: string; step: string }>();
for (const [type, , , step, name, text, actor] of load("role-links")) {
  if (type !== "speech" || !text?.startsWith("14/") || !actor?.startsWith("0/")) continue;
  const font = fonts.get(actor.slice(2));
  assert(
    font &&
      font[2] &&
      step &&
      name &&
      font[3] &&
      (font[2] === name || font[2] === actorAliases[name]),
    name
  );
  const id = Number(text.slice(3));
  assert(!speechStyles.has(id), text);
  speechStyles.set(id, { role: name, style: font[3], step });
}

// Bitmap font names come from the live character records. The numeric
// colors are provisional until comparison with original dialogue pixels.
const palette: Record<string, string> = {
  Rufus: "#ffcf40",
  Rufus_smaller_linebreak: "#ffcf40",
  Rufus_zeitschleife: "#ffe48a",
  Bozo: "#e48888",
  Goal: "#98e4ff",
  Toni: "#ffaecd",
  Doc: "#c8e4ac",
  Garlef: "#ffba7e",
  Beamter1: "#cdb9fc",
  Beamter2: "#b4d9ee",
  Liebold: "#e2c3a7",
  Cletus: "#b0f3e2",
  Argus: "#e5afac",
  Donna: "#f8a1db",
  Harvey: "#a9eaff",
  white: "#ffffff",
  yellow: "#ffe562",
  red: "#ff8888",
  blue: "#87baff",
  light_blue: "#b5e6ff",
  light_brown: "#efcf9f",
  dark_brown: "#cc9c76",
  light_gray: "#e4e4e4",
  dark_gray: "#ababab",
  magenta: "#fa86ed",
  pink: "#ffb3d6",
  torquiose: "#81f7e6",
  dev_Poki: "#ffffff",
  dev_Goal: "#98e4ff",
  dev_Rufus: "#ffcf40",
  "-": "#ffffff",
};
export function speechColor(id: number, role: string | undefined) {
  const style = speechStyles.get(id)?.style;
  if (!style) return role === "Bozo" ? "#e48888" : "#ffcf40";
  const color = palette[style];
  assert(color, style);
  return color;
}
