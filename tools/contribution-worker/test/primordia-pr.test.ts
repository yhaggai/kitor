import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { catalog } from "../src/catalogs";
import { apply, validate } from "../src/csv";
import { openPR } from "../src/github";
import { hash } from "../src/shared";

test("Primordia Worker submits only a corrected catalog to a mock GitHub draft", async () => {
  const config = catalog("primordia");
  const source = await readFile(new URL("../../../" + config.path, import.meta.url), "utf8");
  const edits = { "3:a165997e332176b0-1": "מָה אֵרַע לָכֶם?" };
  const csv = await apply(source, edits, config);
  const base = "a".repeat(40);
  const input = { catalog_id: config.id, edits, base_sha: base, digest: await hash(csv) };
  validate(input);
  const original = globalThis.fetch;
  const files: string[] = [];
  let verifiedDraft = false;
  globalThis.fetch = async (url, options) => {
    const path = String(url);
    const body = options?.body ? JSON.parse(String(options.body)) : undefined;
    if (path.includes("/pulls?") || path.includes("/matching-refs/")) return Response.json([]);
    if (path.endsWith("/git/blobs"))
      assert.equal(body.content, source.replace("מָה קָרָה לָכֶם?", Object.values(edits)[0]));
    if (path.endsWith("/git/trees"))
      files.push(...body.tree.map((entry: { path: string }) => entry.path));
    if (path.endsWith("/pulls")) {
      assert.equal(body.draft, true);
      assert.match(body.title, /Primordia/);
      verifiedDraft = true;
      return Response.json({ number: 1, html_url: "https://example.invalid/pull/1" });
    }
    return Response.json({ sha: base, tree: { sha: base } });
  };
  try {
    await openPR(input, csv, "v1", "b".repeat(64), { id: "test", name: "Test" }, "mock");
    assert.deepEqual(files, [config.path]);
    assert.ok(verifiedDraft);
  } finally {
    globalThis.fetch = original;
  }
});
