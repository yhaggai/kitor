import { createHash } from "node:crypto";
import { readdir, readFile, realpath } from "node:fs/promises";
import { join, relative } from "node:path";

// Report only localization inputs and launcher markers. Do not follow links or
// inspect user profiles. Run on the installed game directory, not the updater.
const root = await realpath(process.argv[2]);
const files: Record<string, string> = {};
const roots: string[] = [];
const markers: string[] = [];

async function scan(dir: string) {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const path = join(dir, entry.name);
    const name = relative(root, path).replaceAll("\\", "/");
    if (entry.isDirectory()) {
      if (!/^(saves?|cache|updater|\.mi3-update-.*)$/i.test(entry.name)) await scan(path);
      continue;
    }
    if (!entry.isFile()) continue;
    if (/^(MI3Game|The Curse of Monkey Island HD\.exe|release\.json)$/i.test(entry.name)) {
      markers.push(name);
    }
    if (/^COMI\.LA0$/i.test(entry.name))
      roots.push(relative(root, dir).replaceAll("\\", "/") || ".");
    if (
      /^(COMI\.LA[012]|FONT[0-4](?:\.NUT(?:_chars\.png)?|\.dat|\.png)|LANGUAGE\.TAB|overrides\.tab|OPENING\.SAN)$/i.test(
        entry.name
      )
    ) {
      files[name] = createHash("sha256")
        .update(await readFile(path))
        .digest("hex");
    }
  }
}

await scan(root);
console.log(JSON.stringify({ markers, roots, files }, null, 2));
if (!markers.length || roots.length !== 1) {
  throw new Error("Expected an HD launcher and a single COMI data root");
}
