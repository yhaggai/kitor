import { execFileSync } from "node:child_process";
import {
  closeSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  readSync,
  writeFileSync,
} from "node:fs";
import { dir, fields, objects } from "./unity.ts";

const out = "dist/art/";
mkdirSync(out, { recursive: true });
function range(file: string, start: number, size: number) {
  const fd = openSync(dir + file, "r"),
    b = Buffer.alloc(size);
  try {
    if (readSync(fd, b, 0, size, start) !== size) throw Error(file);
  } finally {
    closeSync(fd);
  }
  return b;
}
for (const file of readdirSync(dir).filter((x) => /\.assets$/.test(x))) {
  for (const { type, id, data } of objects(readFileSync(dir + file))) {
    if (type === 329 && !process.argv.includes("--extra")) {
      const i = data.indexOf("resources.resource") + 20;
      writeFileSync(
        out + id + ".webm",
        range(
          "resources.resource",
          Number(data.readBigUInt64LE(i)),
          Number(data.readBigUInt64LE(i + 8))
        )
      );
    }
    if (type !== 28) continue;
    const name = fields(data, 0, 1)[0] ?? "";
    if (
      process.argv.includes("--extra")
        ? !/^(tb_gb_page..|Truberbrook_Splash_v3|BildGross|Tafel|sanatorium_code.*|.*Schild.*AlbedoTransparency|tb_map_bg|Ticket_V01_DefaultMaterial_AlbedoTransparency|LoadingScreen_Sprite)$/.test(
            name
          )
        : !/^(tb_composite_menu|menu_background|flyer_e|patientenakte_e|einkaufszettel_e|station_lore|lore_millenium_engl|newspaper_._engl|Trueberbrook-Ortsschild|tresenschild_.)$/.test(
            name
          )
    )
      continue;
    const p = 4 + 4 * Math.ceil(Buffer.byteLength(name) / 4);
    const w = data.readUInt32LE(p + 8),
      h = data.readUInt32LE(p + 12),
      fmt = data.readUInt32LE(p + 20);
    const i = data.indexOf(".assets.resS") - file.indexOf(".") - 12;
    const raw = range(file + ".resS", data.readUInt32LE(i), data.readUInt32LE(i + 4));
    const header = Buffer.alloc(128);
    header.write("DDS ");
    header.writeUInt32LE(124, 4);
    header.writeUInt32LE(0x81007, 8);
    header.writeUInt32LE(h, 12);
    header.writeUInt32LE(w, 16);
    header.writeUInt32LE(raw.length, 20);
    header.writeUInt32LE(32, 76);
    header.writeUInt32LE(4, 80);
    header.write(fmt === 10 ? "DXT1" : "DXT5", 84);
    header.writeUInt32LE(4096, 108);
    const path = out + name + ".dds";
    writeFileSync(path, Buffer.concat([header, raw]));
    execFileSync("ffmpeg", ["-v", "error", "-y", "-i", path, "-vf", "vflip", out + name + ".png"]);
    console.log(name, w, h, i);
  }
}
