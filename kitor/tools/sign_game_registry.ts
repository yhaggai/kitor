import { createPrivateKey, createPublicKey, sign } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { ArtworkSchema, validateRegistry } from "../../packages/registry/src/schema";

const [, , revisionText, output, registryPath = "kitor/patches/registry.json"] = process.argv;
const revision = Number(revisionText);
if (!Number.isSafeInteger(revision) || revision < 1 || !output) {
  throw new Error(
    "Usage: bun kitor/tools/sign_game_registry.ts <revision> <output> [registry.json]"
  );
}
const keyPath = process.env.KITOR_REGISTRY_PRIVATE_KEY_FILE;
if (!keyPath) throw new Error("Set KITOR_REGISTRY_PRIVATE_KEY_FILE to an Ed25519 PEM file");
const key = createPrivateKey(readFileSync(keyPath));
if (key.asymmetricKeyType !== "ed25519") throw new Error("Expected an Ed25519 private key");
const registry = validateRegistry(JSON.parse(readFileSync(registryPath, "utf8")));
const published = registry.games.flatMap((game) => {
  const patches = game.patches.filter((patch) => patch.publish !== false);
  return game.patches.length && !patches.length && !game.discover_without_patch
    ? []
    : [{ ...game, patches }];
});
// Keep the field inside registry so older clients continue to read the same signed envelope.
const products = JSON.parse(
  readFileSync(new URL("../src-tauri/data/steam_products.json", import.meta.url), "utf8")
);
const included = new Set(published.map((game) => game.scummvm_id));
const steam_products = products.filter((product: { games: { id: string }[] }) =>
  product.games.some((game) => included.has(game.id))
);
const readArtwork = (name: string) =>
  JSON.parse(readFileSync(new URL(`../src/data/${name}.json`, import.meta.url), "utf8"));
const covers = readArtwork("game-box-covers");
const banners = readArtwork("game-banners");
const galleries = { ...readArtwork("game-galleries"), ...readArtwork("game-captures") };
const games = published.map((game) => {
  const id = game.scummvm_id;
  const artwork = {
    covers: ArtworkSchema.shape.covers.safeParse(covers[id]).data,
    banner: ArtworkSchema.shape.banner.safeParse(banners[id]).data,
    screenshots: ArtworkSchema.shape.screenshots.safeParse(galleries[id]).data,
  };
  return Object.values(artwork).some(Boolean) ? { ...game, artwork } : game;
});
const signedRegistry = validateRegistry({ ...registry, steam_products, games });
const payload = JSON.stringify({ schema_version: 1, revision, registry: signedRegistry });
const envelope = JSON.stringify({
  payload,
  signature: sign(null, Buffer.from(payload), key).toString("base64"),
});
if (Buffer.byteLength(envelope) > 8_000_000) throw new Error("Signed game registry is too large");
writeFileSync(output, envelope);
const publicKey = createPublicKey(key).export({ format: "jwk" }).x;
if (!publicKey) throw new Error("Could not export the registry public key");
console.log(Buffer.from(publicKey, "base64url").toString("base64"));
