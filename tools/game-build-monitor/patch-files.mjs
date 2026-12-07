import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const run = promisify(execFile);
const workspace = new URL("../../patches-workspace/", import.meta.url);

export async function patchFiles(row, baseline) {
  // The Classic patch consumes data extracted from the Remastered archive.
  if (row.store === "steam" && row.gameId === "tentacle") {
    return {
      originals: [
        baseline.platform === "osx" ? "Dott.app/Contents/Resources/tenta.cle" : "tenta.cle",
      ],
      created: [],
      root: "",
    };
  }
  if (
    row.gameId === "owlboy" &&
    baseline.platform === "osx" &&
    baseline.language === "he" &&
    baseline.patchVersion === "0.2.0-beta.2-kitor2-download1"
  ) {
    const archive = fileURLToPath(new URL("owlboy/he/steam-138-4809/patch.zip", workspace));
    const { stdout } = await run("unzip", ["-p", archive, "patch.json"]);
    return filesFromPlan(JSON.parse(stdout), "osx", "Owlboy.app/Contents/Resources/");
  }
  const folder = new URL(`${row.gameId}/${baseline.language}/`, workspace);
  for (const name of ["patch.json", `patch.${baseline.platform}.candidate.json`]) {
    let plan;
    try {
      plan = JSON.parse(await readFile(new URL(name, folder), "utf8"));
    } catch (error) {
      if (error.code === "ENOENT") continue;
      throw error;
    }
    if (!Object.hasOwn(plan.platforms ?? {}, baseline.platform)) continue;
    const sourceVersion = baseline.patchVersion.replace(/-download\d+$/, "");
    if (plan.version !== baseline.patchVersion && plan.version !== sourceVersion) continue;
    let metadata;
    try {
      metadata = JSON.parse(await readFile(new URL("build-monitor.json", folder), "utf8"));
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
    const storePlan = metadata?.version === plan.version ? metadata.stores[row.store] : undefined;
    const files = plan.platforms[baseline.platform].files ?? plan.files ?? [];
    const isOriginal = ({ original_sha256, original_md5 }) => original_sha256 || original_md5;
    const isNew = (file) => file.operation === "create" || storePlan?.all_destinations_created
      || storePlan?.created?.includes(file.path);
    if (files.some((file) => !isNew(file) && !isOriginal(file))) {
      throw new Error("Patch plan has inputs without recorded original hashes");
    }
    return {
      originals: storePlan?.originals ?? files.filter(isOriginal).map(({ path }) => path),
      created: files.filter(isNew).map(({ path }) => path),
      root: storePlan?.root,
    };
  }
  throw new Error("Matching patch plan unavailable");
}

function filesFromPlan(plan, platform, root) {
  const files = plan.platforms[platform].files ?? plan.files ?? [];
  if (files.some(({ operation, original_sha256 }) => operation !== "create" && !original_sha256)) {
    throw new Error("Patch plan has inputs without recorded original hashes");
  }
  return {
    originals: files.filter((file) => file.original_sha256).map(({ path }) => path),
    created: files.filter(({ operation }) => operation === "create").map(({ path }) => path),
    root,
  };
}
