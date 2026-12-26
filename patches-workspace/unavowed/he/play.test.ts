import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

test("both launchers select dictionaries in the same app with a shared isolated profile", {
  skip: process.platform !== "darwin",
}, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "Unavowed launch "));
  try {
    const play = dir + "/local-play";
    for (const [script, edition] of [
      ["play.command", "Hebrew"],
      ["play-plain.command", "HebrewPlain"],
    ]) {
      fs.copyFileSync(new URL(script, import.meta.url), dir + "/" + script);
      const app = play + "/current/Unavowed.app/Contents";
      fs.mkdirSync(app + "/Resources", { recursive: true });
      fs.mkdirSync(app + "/MacOS", { recursive: true });
      fs.symlinkSync("Unavowed.app", play + "/current/" + edition + ".app");
      fs.writeFileSync(app + "/MacOS/AGS", '#!/bin/zsh\nprint -l -- "$PWD" "$@"\n', {
        mode: 0o700,
      });
      const lines = execFileSync(dir + "/" + script, [], { encoding: "utf8", cwd: "/" })
        .trim()
        .split("\n");
      lines[0] = fs.realpathSync(lines[0]);
      assert.deepEqual(lines, [
        fs.realpathSync(app + "/Resources"),
        "--windowed",
        "--localuserconf",
        "--user-data-dir",
        fs.realpathSync(play + "/saves"),
        "--translation",
        edition,
      ]);
      if (edition === "Hebrew") fs.writeFileSync(play + "/saves/agssave.101", "sentinel");
      else assert.equal(fs.readFileSync(play + "/saves/agssave.101", "utf8"), "sentinel");
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
