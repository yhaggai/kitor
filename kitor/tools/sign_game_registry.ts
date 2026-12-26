import { createPrivateKey, createPublicKey, sign } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { validateRegistry } from "../../packages/registry/src/schema";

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
registry.games = registry.games.flatMap((game) => {
  const patches = game.patches.filter((patch) => patch.publish !== false);
  return game.patches.length && !patches.length && !game.discover_without_patch
    ? []
    : [{ ...game, patches }];
});
// Keep the field inside registry so older clients continue to read the same signed envelope.
const steam_products = JSON.parse(
  readFileSync(new URL("../src-tauri/data/steam_products.json", import.meta.url), "utf8")
);
const readArtwork = (name: string) =>
  JSON.parse(readFileSync(new URL(`../src/data/${name}.json`, import.meta.url), "utf8"));
const covers = readArtwork("game-box-covers");
const banners = readArtwork("game-banners");
const galleries = { ...readArtwork("game-galleries"), ...readArtwork("game-captures") };
const remote = (src: unknown) =>
  typeof src === "string" && src.startsWith("https://assets.kitor.click/");
const artwork = Object.fromEntries(
  registry.games.map(({ scummvm_id: id }) => {
    const cover = covers[id];
    const banner = banners[id];
    const screenshots = galleries[id];
    return [
      id,
      {
        covers:
          cover &&
          [cover.en, cover.he].every(
            (side) =>
              (side.src === "" || remote(side.src)) &&
              (!side.fallbackSrc || remote(side.fallbackSrc))
          )
            ? cover
            : undefined,
        banner:
          banner && ["en", "he", "logo"].every((key) => !banner[key] || remote(banner[key]))
            ? banner
            : undefined,
        screenshots:
          screenshots?.length && screenshots.every((shot: { src: string }) => remote(shot.src))
            ? screenshots
            : undefined,
      },
    ];
  })
);
const signedRegistry = validateRegistry({ ...registry, steam_products, artwork });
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
