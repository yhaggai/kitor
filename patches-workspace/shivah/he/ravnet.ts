import { createCanvas, GlobalFonts } from "@napi-rs/canvas";

export const ravnetBanner = {
  sprite: 165,
  english: "Ravnet New York - Where Jews Connect",
  hebrew: "רבנט ניו יורק – המקום שבו יהודים נפגשים",
};

// The game's fixed-width login field starts beside the label.
// A short, literal field label keeps its text clear of the input rectangle.
export function fitRavnetLogin(translation: Buffer) {
  const key = Buffer.from("Avis Durgan");
  const dictionary = 23 + translation.readUInt32LE(19);
  const oldSize = translation.readUInt32LE(dictionary + 4);
  const end = dictionary + 8 + oldSize;
  let cursor = dictionary + 8;
  function take() {
    const start = cursor;
    const size = translation.readUInt32LE(cursor);
    cursor += 4 + size;
    if (cursor > end) throw Error("Truncated Shivah dictionary");
    return {
      start,
      text: translation.subarray(start + 4, cursor).map((byte, i) => byte - key[i % key.length]),
    };
  }
  while (cursor < end) {
    const source = take();
    const target = take();
    if (Buffer.from(source.text).toString("ascii") !== "Login:") continue;
    if (new TextDecoder("windows-1255").decode(target.text) !== "התחברות:") {
      throw Error("Unexpected Ravnet login label");
    }
    // AGS reverses this legacy label for display; put the colon at the visual right.
    const bytes = [...":משתמש"].map((ch, i) => {
      const code = ch.charCodeAt(0);
      return (code >= 0x5d0 ? code - 0x5d0 + 224 : code) + key[i % key.length];
    });
    const replacement = Buffer.alloc(4 + bytes.length);
    replacement.writeUInt32LE(bytes.length);
    Buffer.from(bytes).copy(replacement, 4);
    const patched = Buffer.concat([
      translation.subarray(0, target.start),
      replacement,
      translation.subarray(cursor),
    ]);
    patched.writeUInt32LE(oldSize + bytes.length - target.text.length, dictionary + 4);
    return patched;
  }
  throw Error("Ravnet login label is missing");
}

export function localizeRavnetBanner(archive: Buffer, font: Buffer) {
  if (!GlobalFonts.register(font, "ShivahRavnet")) throw Error("Cannot load Ravnet lettering");
  const count = archive.readUInt32LE(2509);
  const header =
    7002986 + Number(archive.readBigUInt64LE(2513 + 4 * count + 8 * ravnetBanner.sprite));
  const width = 253;
  const height = 17;
  if (
    archive.subarray(header, header + 8).toString("hex") !== "0400ff00fd001100" ||
    archive.readUInt32LE(header + 8) !== width * height * 4
  )
    throw Error("Unexpected Ravnet banner");
  const start = header + 12;
  const end = start + width * height * 4;
  const ctx = createCanvas(width, height).getContext("2d");
  ctx.direction = "rtl";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#c5e6ec";
  const title = ravnetBanner.hebrew.replace("–", "-");
  let size = 16;
  do {
    ctx.font = `${size--}px ShivahRavnet`;
  } while (size > 7 && ctx.measureText(title).width > width - 12);
  if (ctx.measureText(title).width > width - 12) throw Error("Ravnet title does not fit");
  ctx.fillText(title, width / 2, height / 2);
  const mask = ctx.getImageData(0, 0, width, height).data;
  for (let y = 1; y < height - 1; y++) {
    // Sample both untouched ends of each row to preserve the banner's colour.
    const left = Buffer.from(archive.subarray(start + 4 * y * width, start + 4 * y * width + 4));
    const right = Buffer.from(
      archive.subarray(start + 4 * ((y + 1) * width - 1), start + 4 * (y + 1) * width)
    );
    for (let x = 5; x < width - 5; x++) {
      const i = 4 * (y * width + x);
      const alpha = mask[i + 3] / 255;
      for (let channel = 0; channel < 3; channel++) {
        const base = (left[channel] * (width - 1 - x) + right[channel] * x) / (width - 1);
        archive[start + i + channel] = Math.round(
          base * (1 - alpha) + mask[i + 2 - channel] * alpha
        );
      }
    }
  }
  return { start, end };
}
