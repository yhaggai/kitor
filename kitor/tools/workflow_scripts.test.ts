import { describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const scripts = new URL("../../.github/scripts/", import.meta.url);
const scriptPath = (name: string) => fileURLToPath(new URL(name, scripts));

describe.skipIf(process.platform === "win32")("workflow shell scripts", () => {
  test("all extracted Bash scripts pass syntax validation", () => {
    for (const name of readdirSync(scripts).filter((file) => file.endsWith(".sh"))) {
      expect(spawnSync("bash", ["-n", scriptPath(name)]).status).toBe(0);
    }
  });

  test("dependency gate rejects Chrono in resolved cargo tree", () => {
    const root = mkdtempSync(join(tmpdir(), "workflow-chrono-"));
    try {
      const bin = join(root, "bin");
      mkdirSync(bin);
      writeFileSync(join(bin, "cargo"), '#!/bin/sh\nprintf "%s\\n" "$FAKE_CARGO_TREE"\n', {
        mode: 0o755,
      });
      for (const [tree, expected] of [
        ["serde v1.0.0", 0],
        ["chrono v0.4.0", 1],
      ] as const) {
        const result = spawnSync("bash", [scriptPath("reject-chrono.sh")], {
          cwd: root,
          env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, FAKE_CARGO_TREE: tree },
        });
        expect(result.status).toBe(expected);
      }
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test("branch updater uses the write token only for a behind same-repository PR", () => {
    const root = mkdtempSync(join(tmpdir(), "workflow-update-pr-"));
    try {
      const bin = join(root, "bin");
      mkdirSync(bin);
      const trace = join(root, "trace");
      writeFileSync(
        join(bin, "gh"),
        `#!/bin/sh
case "$*" in
  *git/ref/heads/v1*) printf 'base-sha\\n' ;;
  *pulls?state=open*) printf '1\\tfresh-sha\\n2\\tbehind-sha\\n' ;;
  *compare/base-sha...fresh-sha*) printf '0\\n' ;;
  *compare/base-sha...behind-sha*) printf '1\\n' ;;
  *pulls/2/update-branch*) printf '%s %s\\n' "$GH_TOKEN" "$*" >> "$TRACE" ;;
  *) exit 1 ;;
esac
`,
        { mode: 0o755 }
      );
      const result = spawnSync("bash", [scriptPath("update-pr-branches.sh")], {
        cwd: root,
        env: {
          ...process.env,
          PATH: `${bin}:${process.env.PATH}`,
          TRACE: trace,
          GITHUB_REPOSITORY: "example/repo",
          PR_NUMBER: "",
          GH_TOKEN: "read-token",
          UPDATE_TOKEN: "write-token",
        },
      });
      expect(result.status).toBe(0);
      expect(readFileSync(trace, "utf8")).toContain(
        "write-token api --silent --method PUT repos/example/repo/pulls/2/update-branch -f expected_head_sha=behind-sha"
      );
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
