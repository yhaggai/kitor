import { expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { preflight } from "./validation_preflight";

test("rejects malformed config and protects game folders before Cargo runs", () => {
  for (const invalid of [null, [], 42, { game: 1 }]) expect(() => preflight(invalid, [])).toThrow();
  const root = mkdtempSync(join(tmpdir(), "kitor-preflight-"));
  try {
    const game = join(root, "game"),
      alias = join(root, "alias");
    mkdirSync(game);
    symlinkSync(game, alias, "junction");
    preflight({ game, blank: " " }, [game + "-backup", root]);
    for (const path of [game, join(game, "report.json"), join(alias, "target", "release")]) {
      expect(() => preflight({ game }, [root, path])).toThrow("outside");
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
