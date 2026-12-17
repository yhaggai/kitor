import assert from "node:assert/strict";
import { createPublicKey, verify } from "node:crypto";
import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { validateRegistry } from "../../packages/registry/src/schema";

const [
  ,
  ,
  envelopePath = "games.signed.json",
  provenancePath = "games.signed.provenance.json",
  registryPath,
] = process.argv;
const publicKey = process.env.KITOR_REGISTRY_PUBLIC_KEY ?? "";
assert.match(publicKey, /^[A-Za-z0-9+/]{43}=$/, "Expected the production catalog public key");
const key = createPublicKey({
  key: { kty: "OKP", crv: "Ed25519", x: Buffer.from(publicKey, "base64").toString("base64url") },
  format: "jwk",
});
const bytes = readFileSync(envelopePath);
assert(bytes.length <= 8_000_000, "Signed game registry is too large");
const { payload, signature } = JSON.parse(bytes.toString());
assert(
  verify(null, Buffer.from(payload), key, Buffer.from(signature, "base64")),
  "Invalid catalog signature"
);
const snapshot = JSON.parse(payload);
assert.equal(snapshot.schema_version, 1);
assert(
  Number.isSafeInteger(snapshot.revision) && snapshot.revision > 0,
  "Invalid catalog revision"
);
validateRegistry(snapshot.registry);
const provenance = JSON.parse(readFileSync(provenancePath, "utf8"));
assert.equal(provenance.revision, snapshot.revision);
assert.match(provenance.source_commit, /^[a-f0-9]{40}$/);
if (registryPath) {
  const source = validateRegistry(JSON.parse(readFileSync(registryPath, "utf8")));
  source.games = source.games.flatMap((game) => {
    const patches = game.patches.filter((patch) => patch.publish !== false);
    return game.patches.length && !patches.length && !game.discover_without_patch
      ? []
      : [{ ...game, patches }];
  });
  assert(
    isDeepStrictEqual(snapshot.registry, source),
    "Signed catalog differs from the reviewed registry"
  );
}
console.log(snapshot.revision);
