import { readFileSync, realpathSync } from "node:fs";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";

// Cargo's target directory and the report may not exist yet. Resolve junctions
// in their existing ancestors and fail closed on permission errors.
function canonical(path: string): string {
  try {
    return realpathSync.native(path);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT" || dirname(path) === path) throw error;
    return join(canonical(dirname(path)), basename(path));
  }
}

export function preflight(config: unknown, locations: string[]) {
  if (!config || typeof config !== "object" || Array.isArray(config))
    throw new Error("Expected a game directory map");
  const resolved = locations.map((path) => canonical(resolve(path)));
  for (const value of Object.values(config)) {
    if (typeof value !== "string") throw new Error("Game paths must be strings");
    if (!value.trim()) continue;
    const game = canonical(resolve(value));
    for (const location of resolved) {
      const path = relative(game, location);
      if (!isAbsolute(path) && path !== ".." && !path.startsWith(".." + sep))
        throw new Error("Location must be outside configured game folders: " + location);
    }
  }
}
if (import.meta.main) {
  const [config, ...locations] = process.argv.slice(2);
  if (locations.length !== 4) throw new Error("Expected tool, report, build and Cargo cache paths");
  preflight(JSON.parse(readFileSync(config, "utf8").replace(/^\uFEFF/, "")), locations);
}
