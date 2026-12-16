import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const asset: { sha256: string; bytes: number; url: string } = JSON.parse(
  readFileSync("artwork.json", "utf8")
).game;
const hash = (data: Buffer) => createHash("sha256").update(data).digest("hex");
export function artwork() {
  const cache = "dist/" + asset.sha256 + ".bin";
  mkdirSync("dist", { recursive: true });
  if (asset.url !== "https://assets.kitor.click/patches/truberbrook/he/" + asset.sha256 + ".bin")
    throw Error("Unexpected art URL");
  const bytes = existsSync(cache)
    ? readFileSync(cache)
    : execFileSync("curl", ["-fsS", "--max-time", "120", "--retry", "2", asset.url], {
        maxBuffer: asset.bytes + 1,
      });
  if (bytes.length !== asset.bytes || hash(bytes) !== asset.sha256)
    throw Error("Artwork digest mismatch");
  if (!existsSync(cache)) writeFileSync(cache, bytes);
  return bytes;
}
