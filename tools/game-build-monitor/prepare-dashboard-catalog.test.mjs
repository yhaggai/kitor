import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { writeDashboardCatalog } from "./prepare-dashboard-catalog.mjs";

test("writes games and comparison plans without unrelated registry metadata", async () => {
  const root = await mkdtemp(join(tmpdir(), "dashboard-catalog-"));
  try {
    const registry = join(root, "registry.json");
    const plans = join(root, "plans.json");
    const output = join(root, "catalog.json");
    const games = [{ scummvm_id: "test" }];
    const comparisonPlans = [{ gameId: "test", files: [] }];
    await writeFile(registry, JSON.stringify({ games, other: "ignored" }));
    await writeFile(plans, JSON.stringify(comparisonPlans));
    await writeDashboardCatalog(registry, plans, output);
    assert.deepEqual(JSON.parse(await readFile(output, "utf8")), { games, plans: comparisonPlans });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
