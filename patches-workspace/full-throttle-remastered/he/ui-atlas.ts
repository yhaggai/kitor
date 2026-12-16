import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { deflateRawSync, inflateRawSync } from "node:zlib";
import dxt from "dxt-js";
import { PNG } from "pngjs";
import { readEntry, withArchive } from "./archive.ts";

const headerSize = 12;
const blockSize = 16;
const menuPath =
  /^ui\/(?:(?:mainmenu|howtoplaymenu|controlsmenu|saveloadmenu|bonusmenu|conceptartmenu|jukeboxmenu)\/en\/|optionsmenu\/en_optionsmenu_bundle_pk_).*\.dxt$/;
export const isMenuAtlas = (path: string): boolean => menuPath.test(path);

export interface RgbaImage {
  width: number;
  height: number;
  data: Buffer;
}

export function unpackTexture(data: Buffer) {
  if (data.length < headerSize || data.toString("ascii", 0, 4) !== "DXT5") {
    throw new Error("Expected a block-aligned DXT5 atlas");
  }
  const width = data.readUInt32LE(4);
  const height = data.readUInt32LE(8);
  const size = width * height;
  if (
    !width ||
    !height ||
    width % 4 ||
    height % 4 ||
    !Number.isSafeInteger(size) ||
    size > 64 * 1024 * 1024
  ) {
    throw new Error("Invalid DXT5 atlas dimensions");
  }
  const inflated = inflateRawSync(data.subarray(headerSize), {
    info: true,
    maxOutputLength: size,
  }) as unknown as {
    buffer: Buffer;
    engine: { bytesWritten: number };
  };
  if (
    inflated.buffer.length !== size ||
    inflated.engine.bytesWritten !== data.length - headerSize
  ) {
    throw new Error("Invalid atlas block count");
  }
  return { width, height, blocks: inflated.buffer };
}

export function decodeTexture(source: Buffer): RgbaImage {
  const { width, height, blocks } = unpackTexture(source);
  return {
    width,
    height,
    data: Buffer.from(dxt.decompress(blocks, width, height, dxt.flags.DXT5)),
  };
}

export function rebuildTexture(source: Buffer, edited: RgbaImage) {
  const { width, height, blocks } = unpackTexture(source);
  if (
    edited.width !== width ||
    edited.height !== height ||
    edited.data.length !== width * height * 4
  ) {
    throw new Error("Edited atlas must preserve the original dimensions");
  }
  const original = Buffer.from(dxt.decompress(blocks, width, height, dxt.flags.DXT5));
  const rowWidth = width * 4;
  const tile = Buffer.allocUnsafe(64);
  let changed = 0;
  for (let y = 0; y < height; y += 4) {
    for (let x = 0; x < width; x += 4) {
      let different = false;
      for (let row = 0; row < 4 && !different; row++) {
        const at = (y + row) * rowWidth + x * 4;
        different = original.compare(edited.data, at, at + 16, at, at + 16) !== 0;
      }
      if (!different) continue;
      for (let row = 0; row < 4; row++) {
        const at = (y + row) * rowWidth + x * 4;
        edited.data.copy(tile, row * 16, at, at + 16);
      }
      const block = dxt.compress(tile, 4, 4, dxt.flags.DXT5);
      if (block.length !== blockSize) throw new Error("Unexpected BC3 block size");
      blocks.set(block, ((y / 4) * (width / 4) + x / 4) * blockSize);
      changed++;
    }
  }
  const data = changed
    ? Buffer.concat([source.subarray(0, headerSize), deflateRawSync(blocks, { level: 9 })])
    : source;
  return { data, changed };
}

function main() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { edits: { type: "string" } },
  });
  if (positionals.length !== 2)
    throw new Error("Usage: bun ui-atlas.ts FULL.DATA OUTPUT [--edits PNG_DIRECTORY]");
  const [archive, output] = positionals;
  withArchive(archive, (fd, index) => {
    const names = [...index.keys()].filter(isMenuAtlas).sort();
    if (!names.length) throw new Error("No English menu atlases found");
    mkdirSync(output);
    let files = 0;
    for (const name of names) {
      const png = name.replace(/\.dxt$/, ".png");
      const input = values.edits && join(values.edits, png);
      if (input && !statSync(input, { throwIfNoEntry: false })?.isFile()) continue;
      const stock = readEntry(fd, index.get(name)!);
      const result = input ? rebuildTexture(stock, PNG.sync.read(readFileSync(input))) : undefined;
      if (result && !result.changed) continue;
      const destination = join(output, result ? name : png);
      mkdirSync(dirname(destination), { recursive: true });
      writeFileSync(destination, result ? result.data : PNG.sync.write(decodeTexture(stock)));
      if (result) console.log(`${name}: ${result.changed} blocks updated`);
      files++;
    }
    console.log(`${files} atlases ${values.edits ? "rebuilt" : "exported"}`);
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
