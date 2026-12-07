import { describe, expect, test } from "bun:test";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  csvRows,
  parseJson,
  translationOnly,
  validateEditorialCsv,
  validateReferenceCatalog,
  validator,
} from "./check_translation_pr";

const bytes = (value: string) => Buffer.from(value, "utf8");
describe("translation-only CI gate", () => {
  test("preserves reference source and formatting tokens", () => {
    const old = [{ path: ["line", 0], en: "Hello {name}", he: "שלום {name}" }];
    expect(
      validateReferenceCatalog(
        JSON.stringify(old),
        JSON.stringify([{ ...old[0], he: "היי {name}" }])
      )
    ).toBe(true);
    expect(
      validateReferenceCatalog(
        JSON.stringify(old),
        JSON.stringify([{ ...old[0], path: ["line", 1] }])
      )
    ).toBe(false);
    expect(() =>
      validateReferenceCatalog(JSON.stringify(old), JSON.stringify([{ ...old[0], he: "היי" }]))
    ).toThrow();
  });
  test("validates quoted multiline CSV and Hebrew-only pointed edits", () => {
    const header = "stable_id,path,category,scene,speaker,en,he_unpointed,he_pointed\r\n";
    const old = bytes(`\uFEFF${header}id,[],content,scene,speaker,"Hello, world",שלום,שָׁלוֹם\r\n`);
    const next = bytes(`\uFEFF${header}id,[],content,scene,speaker,"Hello, world",היי,הַיי\r\n`);
    expect(validateEditorialCsv(old, next)).toBe(true);
    expect(
      validateEditorialCsv(
        old,
        bytes(`\uFEFF${header}id,[],content,scene,speaker,"Changed, English",היי,הַיי\r\n`)
      )
    ).toBe(false);
    expect(
      validateEditorialCsv(
        old,
        bytes(`\uFEFF${header}id,[],content,scene,speaker,"Hello, world",היי,שלום\r\n`)
      )
    ).toBe(false);
    expect(csvRows(bytes('a,"line one\nline two"\r\n'))).toEqual([["a", "line one\nline two"]]);
  });
  test("rejects duplicate JSON keys including nested objects", () => {
    expect(() => parseJson('{"a":{"key":1,"key":2}}')).toThrow("Duplicate JSON keys");
    expect(parseJson('{"a":{"key":1},"b":{"key":2}}')).toEqual({ a: { key: 1 }, b: { key: 2 } });
  });
  test("routes executable or mixed source changes to full CI", () => {
    expect(
      translationOnly("base", (...args) => {
        if (args[0] === "diff") return bytes("M\0kitor/src/App.tsx\0");
        throw new Error("unexpected command");
      })
    ).toBe(false);
    expect(
      translationOnly("base", (...args) =>
        args[0] === "diff"
          ? bytes("M\0patches-workspace/game/he/catalog.csv\0")
          : bytes("100755 blob abc\tfile")
      )
    ).toBe(false);
    expect(validator("payload/run.py")).toBeNull();
    expect(validator("patch.json")).toBeNull();
  });
  test("accepts an added translation dictionary in a real Git diff", () => {
    const root = mkdtempSync(join(tmpdir(), "kitor-translation-gate-"));
    const previous = process.cwd();
    try {
      const git = (...args: string[]) => execFileSync("git", args, { cwd: root, stdio: "pipe" });
      git("init", "-q");
      git("config", "user.name", "CI Test");
      git("config", "user.email", "ci@example.test");
      writeFileSync(join(root, "README.md"), "initial\n");
      git("add", ".");
      git("commit", "-qm", "base");
      const base = git("rev-parse", "HEAD").toString().trim();
      const folder = join(root, "patches-workspace/game/he");
      mkdirSync(folder, { recursive: true });
      writeFileSync(join(folder, "translations.json"), JSON.stringify({ greeting: "שלום" }));
      git("add", ".");
      git("commit", "-qm", "translation");
      process.chdir(root);
      expect(translationOnly(base)).toBe(true);
    } finally {
      process.chdir(previous);
      rmSync(root, { recursive: true, force: true });
    }
  });
});
