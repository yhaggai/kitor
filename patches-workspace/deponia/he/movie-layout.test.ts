import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { movieCues } from "./movie-cues.ts";

test("AppKit lays out every caption across resized and flipped views without intercepting clicks", {
  skip: process.platform !== "darwin",
}, () => {
  const directory = mkdtempSync(join(tmpdir(), "deponia-layout-"));
  try {
    const executable = join(directory, "layout");
    execFileSync("clang", [
      "-fobjc-arc",
      "-fblocks",
      "movie-layout.test.m",
      "-framework",
      "Cocoa",
      "-o",
      executable,
    ]);
    const tracks = movieCues();
    execFileSync(executable, { input: JSON.stringify(tracks) });
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
