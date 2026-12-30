import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { PlatformSchema, validateRegistry } from "./schema";
import { undertale } from "./test-fixtures";

const registry = JSON.parse(
  readFileSync(new URL("../../kitor/patches/registry.json", import.meta.url), "utf8")
);
const copy = () => structuredClone(registry);

describe("registry validation", () => {
  test("accepts the checked-in registry", () => {
    expect(validateRegistry(registry).games.length).toBeGreaterThan(0);
  });
  test.each(["macos", "win32", "android"])("rejects unsupported platform %s", (platform) => {
    expect(PlatformSchema.safeParse(platform).success).toBe(false);
  });
  test.each([
    ["unknown tag", (r: typeof registry) => undertale(r).tags.push("clasisc")],
    ["unknown source", (r: typeof registry) => (undertale(r).patches[0].source_type = "gitub")],
    ["unknown language", (r: typeof registry) => (undertale(r).patches[0].language = "hebrew")],
    [
      "unknown store",
      (r: typeof registry) => (undertale(r).patches[0].supported_builds[0].store = "steem"),
    ],
    ["unknown field", (r: typeof registry) => (undertale(r).platfroms = {})],
    [
      "unknown command platform",
      (r: typeof registry) =>
        (undertale(r).behavior.launch.original.commands = { macos: { program: "game" } }),
    ],
    ["invalid hash", (r: typeof registry) => (undertale(r).patches[0].checksum = "abc")],
    ["missing date", (r: typeof registry) => delete undertale(r).added_on],
    ["null date", (r: typeof registry) => (undertale(r).added_on = null)],
    ["invalid date", (r: typeof registry) => (undertale(r).added_on = "2026-02-30")],
    ["duplicate identity", (r: typeof registry) => r.games.push(undertale(r))],
    [
      "legacy native adapters",
      (r: typeof registry) => (undertale(r).behavior.launch.original.native = "undertale"),
    ],
  ] as const)("rejects %s", (_name, mutate) => {
    const candidate = copy();
    mutate(candidate);
    expect(() => validateRegistry(candidate)).toThrow();
  });
  test("allows absent platform commands and the supported niqqud language", () => {
    const candidate = copy();
    undertale(candidate).patches[0].language = "he-x-nikud";
    undertale(candidate).behavior.launch.original = {
      commands: { windows: { program: "game.exe" } },
    };
    expect(() => validateRegistry(candidate)).not.toThrow();
  });
});
