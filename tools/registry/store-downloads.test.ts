import { expect, test } from "bun:test";
import { generateKeyPairSync, verify } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { validateRegistry } from "@kitor/registry/schema";
import registry from "../../kitor/patches/registry.json";
import products from "../../kitor/src-tauri/data/steam_products.json";

test("signer publishes both stores and keeps the existing envelope format", () => {
  const temporary = mkdtempSync(join(tmpdir(), "kitor-catalog-test-"));
  try {
    const { privateKey, publicKey } = generateKeyPairSync("ed25519");
    const keyFile = join(temporary, "test-key.pem");
    const output = join(temporary, "catalog.json");
    writeFileSync(keyFile, privateKey.export({ type: "pkcs8", format: "pem" }), { mode: 0o600 });
    const result = Bun.spawnSync(
      [process.execPath, "kitor/tools/sign_game_registry.ts", "42", output],
      { env: { ...process.env, KITOR_REGISTRY_PRIVATE_KEY_FILE: keyFile } }
    );
    expect(result.exitCode).toBe(0);
    const envelope = JSON.parse(readFileSync(output, "utf8"));
    expect(
      verify(
        null,
        Buffer.from(envelope.payload),
        publicKey,
        Buffer.from(envelope.signature, "base64")
      )
    ).toBe(true);
    const snapshot = JSON.parse(envelope.payload);
    expect(snapshot.schema_version).toBe(1);
    expect(snapshot.revision).toBe(42);
    const signed = validateRegistry(snapshot.registry);
    expect(signed.steam_products).toEqual(products);
    const runaway = signed.artwork?.runaway;
    expect(runaway?.covers?.en.src).toContain("/covers/runaway/en/");
    expect(runaway?.covers?.he.src).toContain("/covers/runaway/he/");
    expect(runaway?.banner?.he).toContain("/banners/runaway/he/");
    expect(runaway?.screenshots?.length).toBe(9);
    expect(signed.games.filter((game) => game.gog).map((game) => game.gog)).toEqual(
      registry.games.filter((game) => game.gog).map((game) => game.gog)
    );
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
});

test("rejects invalid remote store recipes", () => {
  const candidate = structuredClone(products);
  candidate[0].cache_key = "../outside";
  expect(() => validateRegistry({ ...registry, steam_products: candidate })).toThrow();
  expect(() =>
    validateRegistry({ ...registry, steam_products: [products[0], products[0]] })
  ).toThrow();
  expect(() =>
    validateRegistry({
      ...registry,
      steam_products: [{ ...products[0], app_id: 1 }],
    })
  ).toThrow();
});

test("remote artwork rejects non-Kitor image URLs", () => {
  expect(() =>
    validateRegistry({
      ...registry,
      artwork: { runaway: { screenshots: [{ src: "https://example.com/image.jpg" }] } },
    })
  ).toThrow();
});
