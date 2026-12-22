import { readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

export async function writeDashboardCatalog(registryPath, plansPath, outputPath) {
  const [registry, plans] = await Promise.all([
    readFile(registryPath, "utf8").then(JSON.parse),
    readFile(plansPath, "utf8").then(JSON.parse),
  ]);
  await writeFile(outputPath, JSON.stringify({ games: registry.games, plans }));
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  await writeDashboardCatalog(
    "kitor/patches/registry.json",
    "website/.astro/monitor-gog-plans.json",
    "monitor-catalog.json"
  );
}
