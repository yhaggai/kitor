import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Build against the target depot's own Unity and TextMeshPro assemblies.
export function reveal(managed: string, assembly: Buffer) {
  const cwd = join(import.meta.dirname, "rtl");
  const tmp = mkdtempSync(join(tmpdir(), "moomin-rtl-"));
  try {
    const input = join(tmp, "input.dll");
    const output = join(tmp, "patched.dll");
    writeFileSync(input, assembly);
    const run = (...args: string[]) => execFileSync("dotnet", args, { cwd, stdio: "inherit" });
    run("build", "helper", "-c", "Release", "-t:Rebuild", "-p:Managed=" + managed);
    run("run", "--project", "Patch.csproj", "--", managed, input, output);
    return readFileSync(output);
  } finally {
    rmSync(tmp, { recursive: true });
  }
}
