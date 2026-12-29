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

const verification = await request(
  "https://api.cloudflare.com/client/v4/accounts/" + account + "/tokens/verify",
  token
);
if (verification.result?.status !== "active") throw new Error("Inactive R2 account token");

// R2 account tokens use the token ID and SHA-256 of the token as S3 credentials.
const env = {
  PATH: process.env.PATH,
  AWS_ACCESS_KEY_ID: verification.result.id,
  AWS_SECRET_ACCESS_KEY: createHash("sha256").update(token).digest("hex"),
  AWS_DEFAULT_REGION: "auto",
  AWS_EC2_METADATA_DISABLED: "true",
};
const file = "game-descriptions-v1.json";
const target = [
  "--endpoint-url", "https://" + account + ".r2.cloudflarestorage.com",
  "--bucket", "kitor-assets", "--key", "catalog/" + file,
];
const directory = mkdtempSync(join(tmpdir(), "kitor-descriptions-"));
const downloaded = join(directory, file);
try {
  execFileSync("aws", ["s3api", "put-object", ...target, "--body", file,
    "--content-type", "application/json; charset=utf-8", "--cache-control", "public, max-age=300"], { env });
  execFileSync("aws", ["s3api", "get-object", ...target, downloaded], { env });
  if (!readFileSync(file).equals(readFileSync(downloaded))) throw new Error("R2 feed mismatch");
  console.log("Published and verified catalog/" + file);
} finally {
  rmSync(directory, { recursive: true, force: true });
}
NODE
