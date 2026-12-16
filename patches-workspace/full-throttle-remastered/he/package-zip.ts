import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { zipSync } from "fflate";

export function getFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true })
    .flatMap((entry) => {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) return getFiles(path);
      return entry.isFile() ? [path] : [];
    })
    .sort();
}

export function writePackageZip(directory: string, destination: string): void {
  const paths = getFiles(directory)
    .map((path) => relative(directory, path).split(sep).join("/"))
    .sort();
  const entries = Object.fromEntries(
    paths.map((path) => [path, readFileSync(join(directory, path))])
  );
  const archive = zipSync(entries, { level: 6, mtime: new Date(1980, 0, 1) });
  writeFileSync(destination, archive, { flag: "wx" });
}
