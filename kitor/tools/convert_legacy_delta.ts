/** Run the Rust bzip2 converter for inspected legacy delta formats. */
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const tools = dirname(fileURLToPath(import.meta.url));
const result = spawnSync(
  "cargo",
  [
    "run",
    "--quiet",
    "--locked",
    "--release",
    "--manifest-path",
    join(tools, "lifecycle-harness/Cargo.toml"),
    "--bin",
    "convert_legacy_delta",
    "--",
    ...process.argv.slice(2),
  ],
  { stdio: "inherit" }
);
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
