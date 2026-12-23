import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { test } from "node:test";
import { build } from "esbuild";
import { exportPKCS8, generateKeyPair } from "jose";
import { convertV4MiniflareOptions, Miniflare } from "miniflare";
import { catalog } from "../src/catalogs";
import { apply } from "../src/csv";
import { hash } from "../src/shared";

test("Runaway desktop catalog corrections reach the Worker and produce a single CSV change", async () => {
  const bundle = await build({
    entryPoints: ["src/index.ts"],
    bundle: true,
    write: false,
    format: "esm",
    platform: "browser",
    target: "es2022",
  });
  const { privateKey } = await generateKeyPair("RS256", { extractable: true });
  const sha = "a".repeat(40);
  const token = "b".repeat(64);
  const url = "https://example.invalid/pull/1";
  let path = "",
    source = "",
    blob = "",
    tree: string[] = [];
  const mf = new Miniflare(
    convertV4MiniflareOptions({
      workers: [
        {
          modules: true,
          script: bundle.outputFiles[0].text,
          compatibilityDate: "2026-11-01",
          d1Databases: ["DB"],
          bindings: {
            GITHUB_APP_ID: "123",
            GITHUB_PRIVATE_KEY: await exportPKCS8(privateKey),
          },
          outboundService: async (req) => {
            const endpoint = new URL(req.url).pathname.replace("/repos/yhaggai/kitor", "");
            if (endpoint === "/installation") return Response.json({ app_id: 123, id: 456 });
            if (endpoint === "/app/installations/456/access_tokens")
              return Response.json({ token: "test" });
            if (!endpoint) return Response.json({ default_branch: "v1" });
            if (endpoint === "/commits/v1") return Response.json({ sha });
            if (endpoint === "/contents/" + path) return new Response(source);
            if (endpoint === "/pulls")
              return Response.json(req.method === "GET" ? [] : { html_url: url });
            if (endpoint.startsWith("/git/matching-refs/")) return Response.json([]);
            if (endpoint === "/git/commits/" + sha) return Response.json({ tree: { sha } });
            if (endpoint === "/git/blobs")
              blob = ((await req.json()) as { content: string }).content;
            if (endpoint === "/git/trees")
              tree = ((await req.json()) as { tree: { path: string }[] }).tree.map(
                (item) => item.path
              );
            if (["/git/blobs", "/git/trees", "/git/commits", "/git/refs"].includes(endpoint))
              return Response.json({ sha });
            return new Response("Unexpected fixture path", { status: 404 });
          },
        },
      ],
    })
  );
  try {
    const db = await mf.getD1Database("DB");
    for (const name of (await readdir("migrations")).filter((n) => n.endsWith(".sql")).sort()) {
      const sql = await readFile("migrations/" + name, "utf8");
      for (const statement of sql.split(";").filter((s) => s.trim()))
        await db.prepare(statement).run();
    }
    await db
      .prepare(
        "INSERT INTO contributors(id,google_sub,name,created_at) VALUES ('fixture','sub','Reviewer',0)"
      )
      .run();
    await db
      .prepare("INSERT INTO sessions VALUES (?,'fixture',?)")
      .bind(await hash(token), Math.floor(Date.now() / 1000) + 3600)
      .run();
    for (const [id, key, value] of [
      ["runaway", "stage202-large.572", "יֵשׁ לְמַלֵּא אֶת הַגִּלָּיוֹן הָרְפוּאִי תְּחִלָּה."],
      ["runaway-interface", "action.2020.look.1", "מַבָּט עַל @"],
      ["runaway-chapters", "chapter.4", "מִפְגָּשִׁים מֵהַסּוּג\nהָרְבִיעִי!"],
    ]) {
      const config = catalog(id);
      path = config.path;
      source = await readFile("../../" + path, "utf8");
      const edits = { ["2:" + key]: value };
      const expected = await apply(source, edits, config);
      blob = "";
      tree = [];
      const res = await mf.dispatchFetch("http://localhost/submissions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + token,
        },
        body: JSON.stringify({
          catalog_id: id,
          base_sha: sha,
          edits,
          digest: await hash(expected),
        }),
      });
      const result = await res.text();
      assert.equal(res.status, 200, result);
      assert.equal(JSON.parse(result).url, url);
      assert.deepEqual(tree, [path]);
      assert.ok(blob === expected && blob !== source);
      assert.equal(
        await db
          .prepare("SELECT status FROM submissions WHERE catalog_id=?")
          .bind(id)
          .first("status"),
        "complete"
      );
    }
  } finally {
    await mf.dispose();
  }
});
