/** Validation shared by the app release workflow's preparation and notarization steps. */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

export function validateContributionUrl(raw: string): void {
  try {
    const url = new URL(raw);
    if (
      url.protocol !== "https:" ||
      !url.hostname ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      (url.pathname !== "" && url.pathname !== "/")
    )
      throw Error();
  } catch {
    throw new Error("Set KITOR_CONTRIBUTION_API_URL to the production Worker HTTPS origin");
  }
}

export function validateRegistryKey(key: string): void {
  if (!/^[A-Za-z0-9+/]{43}=$/u.test(key)) {
    throw new Error("Configure KITOR_REGISTRY_PUBLIC_KEY for the official release");
  }
}

export function validateNotarizationReport(report: { id: string; status: string }): void {
  console.log(`DMG notarization ${report.id}: ${report.status}`);
  if (report.status !== "Accepted") throw new Error("DMG notarization was not accepted");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  switch (process.argv[2]) {
    case "contribution-url":
      validateContributionUrl(process.env.KITOR_CONTRIBUTION_API_URL ?? "");
      break;
    case "registry-key":
      validateRegistryKey(process.env.KITOR_REGISTRY_PUBLIC_KEY ?? "");
      break;
    case "notarization":
      validateNotarizationReport(JSON.parse(readFileSync(process.argv[3], "utf8")));
      break;
    default:
      throw new Error("Expected contribution-url, registry-key or notarization");
  }
}
