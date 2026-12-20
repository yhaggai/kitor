/** Run the lifecycle harness from the fixture directory used by the app. */
import { spawnSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { hydratePatchInputs } from "./hydrate_patch_inputs";

hydratePatchInputs();
const tools = dirname(fileURLToPath(import.meta.url));
const build = spawnSync(
  "cargo",
  [
    "test",
    "--manifest-path",
    join(tools, "lifecycle-harness/Cargo.toml"),
    "--locked",
    "--release",
    "--no-run",
    "--message-format=json",
  ],
  { encoding: "utf8" }
);
process.stderr.write(build.stderr ?? "");
if (build.error) throw build.error;
if (build.status !== 0) {
  process.stdout.write(build.stdout ?? "");
  process.exit(build.status ?? 1);
}
const binaries = (build.stdout ?? "")
  .split("\n")
  .filter(Boolean)
  .map((line) => JSON.parse(line))
  .filter(
    (event) => event.reason === "compiler-artifact" && event.profile?.test && event.executable
  )
  .map((event) => event.executable as string);
if (!binaries.length) throw new Error("No lifecycle test binaries built");
const env = { ...process.env };
if (process.platform === "darwin") {
  env.PATH = `${resolve(tools, "../src-tauri/vendor/xdelta")}:${env.PATH ?? ""}`;
}
for (const binary of binaries) {
  const result = spawnSync(binary, process.argv.slice(2), {
    cwd: resolve(tools, "../src-tauri"),
    env,
    stdio: "inherit",
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
