import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { catalog, catalogIds, MAX_CATALOG_BYTES } from "../src/catalogs";
import { apply, editedRowsMatch, validate } from "../src/csv";
import { canAppendPR, canonical, findOpenPR, openPR } from "../src/github";
import type { Env } from "../src/shared";

const fixtures: {
  catalog: string;
  source: string;
  expected: string;
  edits: Record<string, string>;
  rejected: Record<string, string>;
}[] = JSON.parse(
  await readFile(new URL("../../../kitor/testdata/contribution-csv.json", import.meta.url), "utf8")
);

test("desktop and Worker agree on changes to every beta catalog", async () => {
  for (const { catalog: id, source, expected, edits, rejected } of fixtures) {
    const config = catalog(id);
    assert.equal(await apply(source, edits, config), expected, id);
    await assert.rejects(apply(source, rejected, config), { status: 400 }, id);
  }
});

test("upstream changes outside edited rows are kept and edited rows must still match", async () => {
  const { source, edits } = fixtures[0];
  const config = catalog("undertale");
  const upstream = source.replace("other,Hi/", "other,Hello/");
  assert.ok(await editedRowsMatch(source, upstream, edits, config));
  assert.equal(
    await apply(upstream, edits, config),
    fixtures[0].expected.replace("other,Hi/", "other,Hello/")
  );
  assert.equal(
    await editedRowsMatch(source, source.replace("demo,Hi/", "demo,Hello/"), edits, config),
    false
  );
  const removed = source.replace("demo,Hi/,שלום/,draft,\r\n", "");
  assert.equal(await editedRowsMatch(source, removed, edits, config), false);
  assert.equal(await editedRowsMatch(removed, source, edits, config), false);
});

test("canonical source resolves the default branch head and preserves the reviewed snapshot", async (t) => {
  const base = "a".repeat(40);
  const head = "b".repeat(40);
  const config = catalog("undertale");
  const api = "https://api.github.com/repos/yhaggai/kitor";
  const endpoints = new Map([
    [api, Response.json({ default_branch: "v1" })],
    [`${api}/commits/v1`, Response.json({ sha: head })],
    [`${api}/compare/${base}...${head}`, Response.json({ status: "ahead" })],
    [`${api}/contents/${config.path}?ref=${base}`, new Response(fixtures[0].source)],
  ]);
  t.mock.method(globalThis, "fetch", async (url: string) => {
    const response = endpoints.get(url);
    assert.ok(response, url);
    endpoints.delete(url);
    return response;
  });
  assert.deepEqual(await canonical(base, "token", config), {
    branch: "v1",
    sha: head,
    csv: fixtures[0].source,
  });
  assert.equal(endpoints.size, 0);
});

test("an existing PR can accept edits only if its fork has the same edited rows", async (t) => {
  const { source, edits } = fixtures[0];
  const config = catalog("undertale");
  const upstream = "a".repeat(40);
  const fork = "b".repeat(40);
  const head = "c".repeat(40);
  const pr = {
    number: 71,
    state: "open",
    html_url: "https://github.com/yhaggai/kitor/pull/71",
    base: { ref: "v1" },
    head: { ref: "kitor-contributions/test", sha: head },
  };
  const input = { base_sha: upstream, digest: "d".repeat(64), edits };
  t.mock.method(globalThis, "fetch", async (url: string) => {
    if (url.endsWith(`/compare/${upstream}...${head}?per_page=1`))
      return Response.json({ merge_base_commit: { sha: fork } });
    assert.ok(url.endsWith(`/contents/${config.path}?ref=${fork}`));
    return new Response(source);
  });
  assert.ok(
    await canAppendPR(pr, input, source.replace("other,Hi/", "other,Hello/"), "token", config)
  );
  assert.equal(
    await canAppendPR(pr, input, source.replace("demo,Hi/", "demo,Hello/"), "token", config),
    false
  );
});

test("all published catalog schemas parse, including the large Disco source and Moomin BOM", async () => {
  for (const id of catalogIds.filter((id) => id !== "drifter")) {
    const config = catalog(id);
    const bytes = await readFile(new URL("../../../" + config.path, import.meta.url));
    assert.ok(bytes.length <= MAX_CATALOG_BYTES, id);
    const source = bytes.toString("utf8");
    assert.equal(await apply(source, {}, config), source, id);
  }
});

test("only allowlisted catalog IDs are accepted", () => {
  assert.throws(
    () =>
      validate({
        catalog_id: "../patch.json",
        base_sha: "a".repeat(40),
        digest: "b".repeat(64),
        edits: { "2:demo": "תיקון" },
      }),
    { status: 400 }
  );
});

test("open draft reuse stays in the same catalog; beta PRs write only their CSV", async () => {
  const config = catalog("undertale");
  const repo = { full_name: "yhaggai/kitor" };
  const parent = "a".repeat(40);
  const id = "b".repeat(64);
  const open = {
    number: 71,
    state: "open",
    html_url: "https://github.com/yhaggai/kitor/pull/71",
    head: { ref: "kitor-contributions/" + id, sha: parent, repo },
    base: { ref: "v1", repo },
  };
  const env = {
    DB: {
      prepare: (sql: string) => {
        assert.match(sql, /catalog_id=\?/);
        return {
          bind: (_contributor: string, id: string) => ({
            all: async () => ({ results: id === "undertale" ? [{ url: open.html_url }] : [] }),
          }),
        };
      },
    },
  } as unknown as Env;
  const original = globalThis.fetch;
  let writes = 0;
  globalThis.fetch = async (url, options) => {
    const endpoint = String(url);
    const body = options?.body ? JSON.parse(String(options.body)) : undefined;
    if (endpoint.includes("/pulls?"))
      return Response.json(endpoint.includes("state=open") ? [open] : []);
    if (endpoint.includes("matching-refs")) return Response.json([]);
    if (endpoint.endsWith("/git/trees")) {
      assert.deepEqual(
        body.tree.map((entry: { path: string }) => entry.path),
        [config.path]
      );
      writes++;
    }
    if (endpoint.endsWith("/pulls")) {
      assert.equal(body.draft, true);
      assert.match(body.title, /Undertale/);
      return Response.json(open);
    }
    assert.ok(!endpoint.includes("/contents/"), "beta PRs don't fetch a binary payload manifest");
    return Response.json({ sha: parent, tree: { sha: parent } });
  };
  try {
    assert.equal(await findOpenPR(env, "user", "v1", "token", catalog("undertale-niqqud")), null);
    assert.equal((await findOpenPR(env, "user", "v1", "token", config))?.html_url, open.html_url);
    const result = await openPR(
      {
        catalog_id: config.id,
        base_sha: parent,
        digest: "c".repeat(64),
        edits: { "2:demo": "היי" },
      },
      "source csv",
      "v1",
      id,
      { id: "user", name: "Test Contributor" },
      "token"
    );
    assert.equal(result.url, open.html_url);
    assert.equal(writes, 1);
  } finally {
    globalThis.fetch = original;
  }
});
