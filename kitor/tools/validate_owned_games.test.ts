import { expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const windows = process.platform === "win32";
const binary =
  process.env.KITOR_VALIDATOR_BINARY ??
  join(
    import.meta.dir,
    "lifecycle-harness/target/debug",
    windows ? "validate_owned_games.exe" : "validate_owned_games"
  );
const hash = (text: string) => new Bun.CryptoHasher("sha256").update(text).digest("hex");

function validate(mode: "valid" | "wrong" | "empty") {
  const root = mkdtempSync(join(tmpdir(), "owned-validation-"));
  try {
    const game = join(root, "owned"),
      workspace = join(root, "patches"),
      folder = join(workspace, "fixture/he");
    mkdirSync(game);
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(game, "original.bin"), "original bytes");
    writeFileSync(join(game, "untouched.save"), "user save");
    const snapshot = () =>
      Object.fromEntries(readdirSync(game).map((name) => [name, readFileSync(join(game, name))]));
    const before = snapshot();
    writeFileSync(join(folder, "payload"), "patched bytes");
    const source = { kind: "copy", path: "payload", sha256: hash("patched bytes") };
    writeFileSync(
      join(folder, "patch.json"),
      JSON.stringify({
        schema_version: 1,
        scummvm_id: "fixture",
        language: "he",
        version: "1",
        filename: "fixture.zip",
        platforms: { windows: {} },
        files: [
          {
            path: "original.bin",
            operation: "modify",
            original_sha256: mode === "wrong" ? "0".repeat(64) : hash("original bytes"),
            source,
          },
          { path: "added.bin", operation: "create", source },
        ],
      })
    );
    const config = join(root, "config.json"),
      report = join(root, "report.json");
    writeFileSync(config, JSON.stringify({ fixture: mode === "empty" ? "" : game }));
    const result = Bun.spawnSync([
      binary,
      config,
      report,
      "--workspace",
      workspace,
      ...(windows ? [] : ["--allow-non-windows"]),
    ]);
    expect(snapshot()).toEqual(before);
    return {
      status: result.exitCode,
      stderr: result.stderr.toString(),
      report: JSON.parse(readFileSync(report, "utf8")),
    };
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}
test("roundtrips a disposable copy and preserves owned files", () => {
  const { report, status } = validate("valid");
  expect(status, JSON.stringify(report)).toBe(0);
  expect(report.nativeWindows).toBe(windows);
  expect(report.results[0].status).toBe("pass");
  expect(report.results[0].details.backedUpFiles).toBe(1);
  expect(report.summary.passed).toBe(1);
});
test("rejects unsupported originals", () => {
  const { report, status } = validate("wrong");
  expect(status).toBe(1);
  expect(report.results[0].status).toBe("fail");
  expect(report.results[0].error).toContain("Unsupported original version: original.bin");
  expect(report.summary.passed).toBe(0);
});
test("blank configuration cannot pass", () => {
  const { report, status, stderr } = validate("empty");
  expect(status).toBe(1);
  expect(report.summary).toEqual({ passed: 0, failed: 0, skipped: 1 });
  expect(stderr).toContain("No games validated");
});
