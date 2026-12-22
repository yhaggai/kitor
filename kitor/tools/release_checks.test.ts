import { describe, expect, test } from "bun:test";
import {
  validateContributionUrl,
  validateNotarizationReport,
  validateRegistryKey,
} from "./release_checks";

describe("release workflow validation", () => {
  test("requires a plain HTTPS contribution origin", () => {
    for (const url of ["https://api.example.com", "https://api.example.com/"]) {
      expect(() => validateContributionUrl(url)).not.toThrow();
    }
    for (const url of [
      "",
      "http://api.example.com",
      "https://user:pass@api.example.com",
      "https://api.example.com/path",
      "https://api.example.com?x=1",
      "https://api.example.com#anchor",
    ]) {
      expect(() => validateContributionUrl(url)).toThrow("production Worker HTTPS origin");
    }
  });

  test("requires the existing release registry key format", () => {
    expect(() => validateRegistryKey("A".repeat(43) + "=")).not.toThrow();
    for (const key of ["", "A".repeat(44), "A".repeat(42) + "-="]) {
      expect(() => validateRegistryKey(key)).toThrow("KITOR_REGISTRY_PUBLIC_KEY");
    }
  });

  test("only accepted notarization reports pass", () => {
    expect(() => validateNotarizationReport({ id: "test", status: "Accepted" })).not.toThrow();
    expect(() => validateNotarizationReport({ id: "test", status: "Invalid" })).toThrow(
      "not accepted"
    );
  });
});
