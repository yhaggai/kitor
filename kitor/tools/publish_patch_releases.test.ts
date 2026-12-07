import { describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { findRelease, mergeRelease, publishAsset } from "./publish_patch_releases";

const entry = () => ({
  scummvm_id: "sq1",
  language: "he",
  version: "RC1-kitor2",
  release_revision: 1,
  filename: "patch.zip",
  checksum: "a".repeat(64),
});

describe("immutable patch publishing", () => {
  test("tracks pointed variants independently and enforces revisions", () => {
    const catalog = { patches: [] as ReturnType<typeof entry>[] };
    const plain = entry();
    expect(mergeRelease(catalog, plain)).toBe(true);
    expect(mergeRelease(catalog, { ...plain })).toBe(false);
    const pointed = { ...plain, language: "he-x-nikud" };
    expect(mergeRelease(catalog, pointed)).toBe(true);
    expect(catalog.patches).toHaveLength(2);
    for (const change of [
      { release_revision: 0 },
      { version: "changed" },
      { checksum: "b".repeat(64) },
      { release_revision: 2 },
      { filename: "../escape.zip" },
    ]) {
      expect(() => mergeRelease(catalog, { ...plain, ...change })).toThrow();
    }
    expect(mergeRelease(catalog, { ...plain, version: "RC2", release_revision: 2 })).toBe(true);
  });

  test("finds a draft on a later API page and rejects duplicate drafts", () => {
    const draft = { id: 42, tag_name: "tag", draft: true };
    expect(
      findRelease(
        "owner/repo",
        "tag",
        () => null,
        () => JSON.stringify([[{ tag_name: "other" }], [draft]])
      )
    ).toEqual(draft);
    expect(() =>
      findRelease(
        "owner/repo",
        "tag",
        () => null,
        () => JSON.stringify([[draft], [draft]])
      )
    ).toThrow("Multiple releases");
  });

  test("does not publish a draft when upload fails", () => {
    const root = mkdtempSync(join(tmpdir(), "kitor-publish-test-"));
    try {
      const artifact = join(root, "patch.zip");
      writeFileSync(artifact, "payload");
      const calls: string[][] = [];
      expect(() =>
        publishAsset("owner/repo", "a".repeat(40), "tag", artifact, "notes", {
          find: () => ({ id: 42, draft: true, prerelease: false, assets: [] }),
          command: (...args) => {
            calls.push(args);
            throw new Error("upload failed");
          },
          input: () => {
            throw new Error("draft should not be published");
          },
        })
      ).toThrow("upload failed");
      expect(calls).toHaveLength(1);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test("refuses to replace a published release with different bytes", () => {
    const root = mkdtempSync(join(tmpdir(), "kitor-publish-test-"));
    try {
      const artifact = join(root, "patch.zip");
      writeFileSync(artifact, "new bytes");
      expect(() =>
        publishAsset("owner/repo", "a".repeat(40), "tag", artifact, "notes", {
          find: () => ({
            id: 42,
            draft: false,
            prerelease: false,
            assets: [{ name: "patch.zip" }],
          }),
          command: (...args) => {
            expect(args[1]).toBe("download");
            writeFileSync(join(args[args.indexOf("--dir") + 1], "patch.zip"), "old bytes");
            return "";
          },
        })
      ).toThrow("Immutable release");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test("resumes a draft and publishes only after a verified upload", () => {
    const root = mkdtempSync(join(tmpdir(), "kitor-publish-test-"));
    try {
      const artifact = join(root, "patch.zip");
      writeFileSync(artifact, "payload");
      const release = {
        id: 42,
        draft: true,
        prerelease: false,
        assets: [] as { name: string; size: number }[],
      };
      const calls: string[] = [];
      publishAsset("owner/repo", "a".repeat(40), "tag", artifact, "notes", {
        find: () => release,
        command: (...args) => {
          calls.push(args.join(" "));
          if (args[0] === "release") {
            release.assets.push({ name: "patch.zip", size: 7 });
            return "";
          }
          return JSON.stringify(release);
        },
        input: (body, ...args) => {
          expect(args).toContain("PATCH");
          expect(body).toEqual({ draft: false });
          release.draft = false;
          return JSON.stringify(release);
        },
      });
      expect(calls.some((call) => call.startsWith("release upload"))).toBe(true);
      expect(release.draft).toBe(false);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
