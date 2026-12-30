import { access, copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = fileURLToPath(new URL("..", import.meta.url));
const repo = path.resolve(root, "..");
const generated = path.join(root, "src/generated");
await mkdir(generated, { recursive: true });
try {
  await access(path.join(repo, "kitor/patches/registry.json"));
} catch {
  await access(path.join(generated, "catalog.json"));
  console.log("Using bundled catalog and shared component snapshot.");
  process.exit(0);
}
const read = async (p) => JSON.parse(await readFile(path.join(repo, p), "utf8"));
const registry = await read("kitor/patches/registry.json");
const artwork = await read("kitor/src/data/game-box-covers.json");
const descriptions = await read("kitor/src/data/game-descriptions.he.json");
const galleries = {
  ...(await read("kitor/src/data/game-galleries.json")),
  ...(await read("kitor/src/data/game-captures.json")),
};
const banners = await read("kitor/src/data/game-banners.json");
const layouts = await read("kitor/src/data/game-banner-layers.json");
for (const [id, banner] of Object.entries(banners)) {
  const layout = layouts[id];
  const sources = new Set([
    banner.en,
    banner.he,
    banner.logo,
    banner.logoHe,
    layout?.background,
    layout?.logo,
    layout?.logoHe,
  ]);
  for (const src of sources) {
    if (!src?.startsWith(`/covers/${id}/`)) continue;
    if (path.basename(src) !== src.slice(`/covers/${id}/`.length)) {
      throw new Error(`Invalid bundled banner path: ${src}`);
    }
    const dest = path.join(root, "public", src);
    await mkdir(path.dirname(dest), { recursive: true });
    await copyFile(path.join(repo, "kitor/public", src), dest);
  }
}
function gameBanner(id) {
  const banner = banners[id];
  const layout = layouts[id];
  if (!layout || layout.source !== banner?.he) return banner;
  const { background, logo, logoHe, placement, aspectRatio } = layout;
  return {
    ...banner,
    aspectRatio: aspectRatio ?? banner.aspectRatio,
    layers: { background, logo, logoHe, placement },
  };
}
const localPreviews = [
  {
    scummvm_id: "full-throttle-remastered",
    title: "Full Throttle Remastered",
    title_he: "הילוך שיא (המהדורה המחודשת)",
    added_on: "2026-12-16",
    steam_app_id: 228360,
    platforms: { windows: true, osx: false, linux: false },
    patches: [],
    localPreview: true,
  },
];
const catalog = [];
const registeredIds = new Set(registry.games.map((game) => game.scummvm_id));
for (const game of [
  ...registry.games,
  ...localPreviews.filter((game) => !registeredIds.has(game.scummvm_id)),
]) {
  const covers = artwork[game.scummvm_id] ?? { he: { src: "" }, en: { src: "" } };
  for (const lang of ["he", "en"]) {
    const src = covers[lang].src;
    if (!src) continue;
    if (src === `/covers/${game.scummvm_id}/${lang}.webp`) {
      const publicPath = src.slice(1);
      const destination = path.join(root, "public", publicPath);
      await mkdir(path.dirname(destination), { recursive: true });
      await copyFile(path.join(repo, "kitor/public", publicPath), destination);
      continue;
    }
    if (game.scummvm_id === "sq6" && lang === "he" && src === "/cover-sq6-he.jpg") {
      await copyFile(
        path.join(repo, "kitor/public", src.slice(1)),
        path.join(root, "public", src.slice(1))
      );
      continue;
    }
    const localCover =
      src === `/cover-${game.scummvm_id}.jpg` ||
      src === `/cover-${game.scummvm_id}-${lang}.svg` ||
      (game.scummvm_id === "monkey-se" && src === "/monkey-classic-en.jpg") ||
      (game.scummvm_id === "monkey2-se" && src === "/monkey2-classic-en.jpg");
    if (localCover && /^\/[a-z0-9-]+\.(jpg|svg)$/.test(src)) {
      await copyFile(
        path.join(repo, "assets/game-boxes/desktop-sources", src.slice(1)),
        path.join(root, "public", src.slice(1))
      );
      continue;
    }
    const url = new URL(src);
    if (url.protocol !== "https:" || url.hostname !== "assets.kitor.click")
      throw new Error(`Expected Cloudflare artwork for ${game.scummvm_id} (${lang})`);
  }
  const translation = game.patches.find(
    (patch) => patch.language === "he" && patch.publish !== false
  );
  const preview = game.patches.find(
    (patch) => patch.language === "he" && patch.source_type === "local-preview"
  );
  const description = descriptions[game.scummvm_id];
  const gallery = galleries[game.scummvm_id];
  for (const { src } of gallery ?? []) {
    if (!/^\/screenshots\/[a-z0-9-]+\/[a-z0-9-]+\.jpg$/.test(src)) continue;
    const publicPath = src.slice(1);
    const destination = path.join(root, "public", publicPath);
    await mkdir(path.dirname(destination), { recursive: true });
    await copyFile(path.join(repo, "kitor", "public", publicPath), destination);
  }
  catalog.push({
    id: game.scummvm_id,
    tags: game.tags,
    added_on: game.added_on,
    title: game.title,
    title_he: game.title_he,
    covers,
    platforms: game.platforms,
    hebrew: Boolean(translation),
    ...((game.localPreview || (!translation && preview)) && {
      localPreview: true,
    }),
    banner: gameBanner(game.scummvm_id),
    descriptionHe: description?.description,
    descriptionEn: description?.descriptionEn,
    sourceUrl: description?.sourceUrl,
    screenshot: gallery?.[0]?.src,
    screenshots: gallery?.every((image) => image.altHe)
      ? gallery.map(({ src, alt, altHe }) => ({ src, alt, altHe }))
      : undefined,
    translationCredit:
      translation?.author ??
      preview?.author ??
      (game.localPreview ? "Hebrew Adventure; Kitor native adaptation" : undefined),
    steamAppId: game.steam_app_id,
    gogSlug: game.gog?.slug,
    gogProductId: game.gog?.id,
  });
}
const snapshot = path.join(generated, "catalog.json");
const existing = await readFile(snapshot, "utf8").catch((error) => {
  if (error.code !== "ENOENT") throw error;
  return "[]";
});
// Preserve the committed snapshot's formatting on repeated builds.
if (JSON.stringify(JSON.parse(existing)) !== JSON.stringify(catalog)) {
  await writeFile(snapshot, `${JSON.stringify(catalog, null, 2)}\n`);
}
await copyFile(
  path.join(repo, "kitor/src/lib/relatedGames.ts"),
  path.join(generated, "relatedGames.ts")
);
// The desktop remains the maintained source; the website supplies its own translator.
for (const filename of ["BannerArtwork.tsx", "GameBanner.module.css"]) {
  await copyFile(
    path.join(repo, "packages/ui/src/components", filename),
    path.join(generated, filename)
  );
}
const components = path.join(repo, "kitor/src/components");
const gameBox = await readFile(path.join(components, "GameBox.tsx"), "utf8");
await writeFile(
  path.join(generated, "GameBox.tsx"),
  gameBox.replace('from "@kitor/ui"', 'from "../lib/game-box-translation"')
);
await copyFile(
  path.join(components, "GameBox.module.css"),
  path.join(generated, "GameBox.module.css")
);
await copyFile(
  path.join(repo, "packages/ui/src/assets/kitor-logo.svg"),
  path.join(generated, "kitor-logo.svg")
);
await sharp(path.join(root, "public/art/night.png"))
  .resize({ width: 1920, withoutEnlargement: true })
  .webp({ quality: 85 })
  .toFile(path.join(root, "public/art/night.webp"));
console.log(`Synced shared banner, GameBox and ${catalog.length} supported games.`);
