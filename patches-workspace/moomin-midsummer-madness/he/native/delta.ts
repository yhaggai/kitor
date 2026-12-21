import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";

const { loadBsdiff } = createRequire(import.meta.url)("bsdiff-wasm");
export const hash = (b: Buffer) => createHash("sha256").update(b).digest("hex");
export function apply(input: string, patch: string) {
  const tmp = mkdtempSync(join(tmpdir(), "moomin-"));
  try {
    const out = join(tmp, "patched");
    execFileSync("/usr/bin/bspatch", [input, out, patch]);
    return readFileSync(out);
  } finally {
    rmSync(tmp, { recursive: true });
  }
}
export async function delta(input: string, output: Buffer, path: string) {
  const tmp = mkdtempSync(join(tmpdir(), "moomin-"));
  try {
    const tool = await loadBsdiff();
    tool.FS.mkdir("/work");
    tool.FS.mount(tool.NODEFS, { root: tmp }, "/work");
    tool.FS.chdir("/work");
    writeFileSync(join(tmp, "before"), readFileSync(input));
    writeFileSync(join(tmp, "after"), output);
    assert.equal(await tool.callMain(["before", "after", "diff"]), 0);
    const diff = join(tmp, "diff");
    assert.equal(hash(apply(input, diff)), hash(output));
    const data = readFileSync(diff);
    writeFileSync(path, data);
    return hash(data);
  } finally {
    rmSync(tmp, { recursive: true });
  }
}
