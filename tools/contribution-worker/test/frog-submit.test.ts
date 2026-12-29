import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { build } from "esbuild";
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from "jose";
import { convertV4MiniflareOptions, Miniflare } from "miniflare";
import { identity } from "../src/auth";
import { apply, manifestChecksum, records, validate } from "../src/csv";
import { attribution } from "../src/github";
import { challenge, type Env, hash } from "../src/shared";

const source = await readFile(
  "../../patches-workspace/frog-detective-1/he/translation-catalog.csv",
  "utf8"
);
const preview = source.replace("חֲזָרָה", "לַחֲזֹר");
const bridge = `
export const github=()=>{throw Error('unexpected network request')}
export const source=github,appendPR=github,canAppendPR=github
export const installation=async()=> 'local'
export const findOpenPR=async()=>undefined
export const canonical=async(sha,token,config)=>{
 if(config.path!=='patches-workspace/frog-detective-1/he/translation-catalog.csv')throw Error('path')
 return {branch:'main',sha,csv:${JSON.stringify(source)}}
}
export const openPR=async(input,csv)=>{
 if(csv!==${JSON.stringify(preview)})throw Error('incorrect submission')
 return {url:'https://example.invalid/test',existing:false}
}`;
test("Frog Detective through local /submissions with simulated GitHub", async () => {
  const bundle = await build({
    entryPoints: ["src/index.ts"],
    plugins: [
      {
        name: "offline",
        setup(api) {
          api.onLoad({ filter: /github[.]ts$/ }, () => ({ contents: bridge }));
        },
      },
    ],
    bundle: true,
    write: false,
    format: "esm",
    platform: "browser",
    target: "es2022",
  });
  const mf = new Miniflare(
    convertV4MiniflareOptions({
      workers: [
        {
          modules: true,
          script: bundle.outputFiles[0].text,
          compatibilityDate: "2026-11-01",
          d1Databases: ["DB"],
          bindings: {
            PUBLIC_URL: "http://127.0.0.1:8787",
            GITHUB_APP_ID: "5666467",
            GOOGLE_CLIENT_ID: "test",
            GOOGLE_CLIENT_SECRET: "test",
          },
        },
      ],
    })
  );
  try {
    const db = await mf.getD1Database("DB");
    const sql =
      (await readFile("migrations/0001_identity.sql", "utf8")) +
      (await readFile("migrations/0002_notifications.sql", "utf8")) +
      (await readFile("migrations/0003_email_consent.sql", "utf8")) +
      (await readFile("migrations/0004_contribution_pr_reuse.sql", "utf8")) +
      (await readFile("migrations/0005_submission_catalog.sql", "utf8"));
    for (const statement of sql.split(";").filter((s) => s.trim()))
      await db.prepare(statement).run();
    const post = (path: string, b: any, token?: string) =>
      mf.dispatchFetch("http://localhost" + path, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(b),
      });
    assert.equal((await post("/submissions", {})).status, 401);
    const verifier = "a".repeat(64);
    const start = (await (
      await post("/auth/start", { challenge: await challenge(verifier) })
    ).json()) as any;
    assert.equal(
      new URL(start.authorization_url).searchParams.get("code_challenge_method"),
      "S256"
    );
    assert.equal((await post("/auth/poll", { id: start.id, verifier: "wrong" })).status, 401);
    assert.equal(
      ((await (await post("/auth/poll", { id: start.id, verifier })).json()) as any).pending,
      true
    );
    await db
      .prepare("INSERT INTO contributors(id,google_sub,name,created_at) VALUES (?,?,?,?)")
      .bind("test-user", "sub", "Test Contributor", 0)
      .run();
    await db
      .prepare("UPDATE login_attempts SET status='ready',contributor_id='test-user' WHERE id=?")
      .bind(start.id)
      .run();
    const session = (await (await post("/auth/poll", { id: start.id, verifier })).json()) as any;
    assert.equal(session.contributor.name, "Test Contributor");
    const payload = {
      base_sha: "a".repeat(40),
      catalog_id: "frog-detective-1",
      edits: { "2:_menu/back": "לַחֲזֹר" },
      digest: await hash(preview),
    };
    const result = await post("/submissions", payload, session.token);
    assert.equal(result.status, 200, await result.text());
    const saved = await db
      .prepare("SELECT edits_json FROM submissions WHERE catalog_id=? AND status='complete'")
      .bind(payload.catalog_id)
      .first();
    assert.deepEqual(JSON.parse(String(saved?.edits_json)), payload.edits);
  } finally {
    await mf.dispose();
  }
});
