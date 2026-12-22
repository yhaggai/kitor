import { describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  findRelease,
  mergeRelease,
  publishAsset,
  publishWithRecovery,
  supersedingBranch,
} from "./publish_patch_releases";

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

describe("publication recovery after a workflow change", () => {
  const commit = "a".repeat(40);
  const head = "b".repeat(40);

  function command(status: string, changed: boolean, current = head) {
    return (...args: string[]): string => {
      const path = args[1];
      if (path === "repos/owner/repo") return JSON.stringify({ default_branch: "v1" });
      if (path.endsWith("/git/ref/heads/v1")) return JSON.stringify({ object: { sha: current } });
      if (path.endsWith(`/compare/${commit}...${head}`)) return JSON.stringify({ status });
      if (path.endsWith(`/contents/.github/workflows?ref=${commit}`)) {
        return JSON.stringify([{ name: "publish.yml", sha: "old" }]);
      }
      if (path.endsWith(`/contents/.github/workflows?ref=${head}`)) {
        return JSON.stringify([{ name: "publish.yml", sha: changed ? "new" : "old" }]);
      }
      throw new Error(`Unexpected API request: ${path}`);
    };
  }

  test("requeues only a reviewed ancestor with different workflow files", () => {
    expect(supersedingBranch("owner/repo", commit, command("ahead", true))).toBe("v1");
    expect(supersedingBranch("owner/repo", commit, command("ahead", false))).toBeNull();
    expect(supersedingBranch("owner/repo", commit, command("diverged", true))).toBeNull();
    expect(supersedingBranch("owner/repo", commit, command("identical", false, commit))).toBeNull();
  });

  test("skips publishing when a newer workflow has superseded validation", () => {
    expect(
      publishWithRecovery(
        () => {
          throw new Error("must not publish");
        },
        () => "v1"
      )
    ).toBe("v1");
  });

  test("recovers from a workflow change racing the release request", () => {
    let checks = 0;
    expect(
      publishWithRecovery(
        () => {
          throw new Error("gh: Resource not accessible by integration (HTTP 403)");
        },
        () => (++checks === 2 ? "v1" : null)
      )
    ).toBe("v1");
    expect(checks).toBe(2);
  });

  test("preserves unrelated permission and package errors", () => {
    for (const message of ["HTTP 403", "Immutable release mismatch"]) {
      expect(() =>
        publishWithRecovery(
          () => {
            throw new Error(message);
          },
          () => null
        )
      ).toThrow(message);
    }
    expect(
      publishWithRecovery(
        () => {},
        () => null
      )
    ).toBeNull();
  });
});
