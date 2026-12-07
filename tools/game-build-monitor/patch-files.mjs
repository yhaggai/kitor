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
    const files = plan.platforms[baseline.platform].files ?? plan.files ?? [];
    if (row.store === "steam" && row.gameId === "sq4" && sourceVersion === "0.1.1") {
      // The loose SCI resources are built from the Steam CD map and volume.
      return {
        originals: ["RESOURCE.MAP", "RESOURCE.000"],
        created: files.map(({ path }) => path),
        root: "2016_SpaceQuestCollection/sq4/",
      };
    }
    const isOriginal = ({ original_sha256, original_md5 }) => original_sha256 || original_md5;
    // SQ2's unguarded copy destinations were absent from its verified Steam and GOG baselines.
    const isNew = (file) => file.operation === "create" || (row.gameId === "sq2"
      && baseline.patchVersion === "1.0-kitor2" && file.operation === "install"
      && file.source?.kind === "copy" && !isOriginal(file));
    if (files.some((file) => !isNew(file) && !isOriginal(file))) {
      throw new Error("Patch plan has inputs without recorded original hashes");
    }
    return {
      originals: files.filter(isOriginal).map(({ path }) => path),
      created: files.filter(isNew).map(({ path }) => path),
      root: row.store === "steam" && ["sq1", "sq2"].includes(row.gameId)
        ? `2016_SpaceQuestCollection/${row.gameId}/` : undefined,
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
