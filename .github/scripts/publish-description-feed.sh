#!/usr/bin/env bash
set -euo pipefail

node --input-type=module <<'NODE'
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const account = process.env.CLOUDFLARE_ACCOUNT_ID;
if (!/^[a-f0-9]{32}$/.test(account)) throw new Error("Invalid CLOUDFLARE_ACCOUNT_ID");

async function request(url, token) {
  const response = await fetch(url, {
    headers: { Authorization: "Bearer " + token },
    redirect: "error",
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) throw new Error(new URL(url).hostname + " returned HTTP " + response.status);
  return response.json();
}

let token = process.env.CLOUDFLARE_API_TOKEN;
if (!token && process.env.INFISICAL_DESCRIPTIONS_SERVICE_TOKEN) {
  const url = new URL("https://app.infisical.com/api/v3/secrets/raw/KITOR_DESCRIPTION_R2_TOKEN");
  url.search = new URLSearchParams({
    workspaceSlug: "kitor-ci-s3up",
    environment: "prod",
    secretPath: "/descriptions",
    include_imports: "false",
  });
  token = (await request(url, process.env.INFISICAL_DESCRIPTIONS_SERVICE_TOKEN)).secret.secretValue;
}
if (!token) throw new Error("Missing description publisher credential");

const api = "https://api.cloudflare.com/client/v4/";
const accountUrl = api + "accounts/" + account;
const file = "game-descriptions-v1.json";
const key = "catalog/" + file;
const contentType = "application/json; charset=utf-8";
const cacheControl = "public, max-age=300";
const auth = { Authorization: "Bearer " + token };
const verification = await fetch(accountUrl + "/tokens/verify", {
  headers: auth,
  redirect: "error",
  signal: AbortSignal.timeout(30000),
});
if ([401, 403].includes(verification.status)) {
  const user = await request(api + "user/tokens/verify", token);
  if (user.result?.status !== "active") throw new Error("Inactive Cloudflare user token");
  const url = accountUrl + "/r2/buckets/kitor-assets/objects/" + key;
  const body = readFileSync(file);
  const upload = await fetch(url, {
    method: "PUT",
    headers: { ...auth, "Content-Type": contentType, "Cache-Control": cacheControl },
    body,
    redirect: "error",
    signal: AbortSignal.timeout(30000),
  });
  if (!upload.ok) throw new Error("R2 upload failed with HTTP " + upload.status);
  const stored = await fetch(url, { headers: auth, redirect: "error", signal: AbortSignal.timeout(30000) });
  if (!stored.ok || !body.equals(Buffer.from(await stored.arrayBuffer()))) {
    throw new Error("R2 feed mismatch");
  }
  console.log("Published and verified " + key);
  process.exit(0);
}
if (!verification.ok) throw new Error("Cloudflare verification failed with HTTP " + verification.status);
const accountToken = (await verification.json()).result;
if (accountToken?.status !== "active") throw new Error("Inactive R2 account token");

// R2 account tokens use the token ID and SHA-256 of the token as S3 credentials.
const env = {
  PATH: process.env.PATH,
  AWS_ACCESS_KEY_ID: accountToken.id,
  AWS_SECRET_ACCESS_KEY: createHash("sha256").update(token).digest("hex"),
  AWS_DEFAULT_REGION: "auto",
  AWS_EC2_METADATA_DISABLED: "true",
};
const target = [
  "--endpoint-url", "https://" + account + ".r2.cloudflarestorage.com",
  "--bucket", "kitor-assets", "--key", key,
];
const directory = mkdtempSync(join(tmpdir(), "kitor-descriptions-"));
const downloaded = join(directory, file);
try {
  execFileSync("aws", ["s3api", "put-object", ...target, "--body", file,
    "--content-type", contentType, "--cache-control", cacheControl], { env });
  execFileSync("aws", ["s3api", "get-object", ...target, downloaded], { env });
  if (!readFileSync(file).equals(readFileSync(downloaded))) throw new Error("R2 feed mismatch");
  console.log("Published and verified " + key);
} finally {
  rmSync(directory, { recursive: true, force: true });
}
NODE
