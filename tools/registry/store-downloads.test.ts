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
    if (result.exitCode !== 0) throw new Error(result.stderr.toString());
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
    const publishedIds = new Set(signed.games.map((game) => game.scummvm_id));
    const curse = signed.games.find((game) => game.scummvm_id === "curse-of-monkey-island");
    expect(curse?.tags).toContain("hot-kitor");
    expect(curse?.patches.map((patch) => patch.version)).toEqual(["1.1-kitor1", "2.5.5-kitor2"]);
    expect(curse?.artwork?.banner?.he).toContain("/banners/curse-of-monkey-island/he/");
    expect(curse?.artwork?.screenshots).toHaveLength(4);
    expect(signed.steam_products).toEqual(
      products.filter((product) => product.games.some((game) => publishedIds.has(game.id)))
    );
    const unavowed = signed.games.find((game) => game.scummvm_id === "unavowed")?.artwork;
    expect(unavowed?.covers?.en.src).toContain("/covers/unavowed/en/");
    expect(unavowed?.covers?.he.src).toContain("/covers/unavowed/he/");
    expect(unavowed?.banner?.he).toContain("/banners/unavowed/he/");
    expect(unavowed?.screenshots?.length).toBe(4);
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

test("A Short Hike uses the matching Steam depot and launch layout on each platform", () => {
  const catalog = validateRegistry({ ...registry, steam_products: products });
  const game = catalog.games.find((entry) => entry.scummvm_id === "a-short-hike");
  const recipes = catalog.steam_products?.filter((entry) => entry.app_id === game?.steam_app_id);
  expect(recipes).toHaveLength(2);
  const windows = recipes?.find((entry) => entry.platform === "windows");
  expect(windows?.depot_id).toBe(1055541);
  expect(recipes?.find((entry) => !entry.platform)?.depot_id).toBe(1055542);
  expect(game?.platforms).toMatchObject({ windows: true, osx: true });
  const command = game?.behavior?.launch?.original?.commands?.windows;
  expect(command?.program).toBe("AShortHike.exe");
  expect(windows?.required_files).toContain(command?.program);
  expect(game?.behavior?.detection?.layouts).toContainEqual(
    expect.objectContaining({
      required_files: [command?.program, ...(command?.required_files ?? [])],
    })
  );
});

test("remote artwork rejects non-Kitor image URLs", () => {
  expect(() =>
    validateRegistry({
      ...registry,
      games: [
        {
          ...registry.games[0],
          artwork: { screenshots: [{ src: "https://example.com/image.jpg" }] },
        },
      ],
    })
  ).toThrow();
});
