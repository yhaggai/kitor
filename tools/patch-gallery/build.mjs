import { readFile, mkdir, copyFile, writeFile, access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '../..');
const read = async p => JSON.parse(await readFile(path.join(repo, p), 'utf8'));
const metadata = await read('patches-metadata/all_games.json');
const queue = await read('assets/game-boxes/imports/2026-10-25/queue.json');
const manifest = await read('assets/game-boxes/covers/manifest.json');
const descriptions = await read('kitor/src/data/game-descriptions.he.json');
const out = path.join(here, 'dist');
await mkdir(path.join(out, 'covers'), { recursive: true });
const games = [];
const results = new Map();
let cursor = 0;
async function worker() {
while (cursor < metadata.length) {
  const game = metadata[cursor++];
  const imported = queue.games.find(g => g.source_idx === game.idx);
  const mappedId = Object.entries(descriptions).find(([, d]) => d.metadataSource?.match(/\/(\d+)_/)?.[1] === String(game.idx).padStart(3, '0'))?.[0];
  const art = manifest.games.find(g => g.game_id === mappedId || g.game_id === imported?.game_id);
  const covers = {};
  for (const lang of ['he', 'en']) {
    const candidates = [art?.covers[lang]?.file && path.join(repo, 'assets/game-boxes', art.covers[lang].file), imported?.sources[lang]?.file && path.join(repo, 'assets/game-boxes/imports/2026-10-25', imported.sources[lang].file)];
    for (const candidate of candidates.filter(Boolean)) {
      try { await access(candidate); } catch { continue; }
      const filename = `${game.idx}-${lang}${path.extname(candidate)}`;
      await copyFile(candidate, path.join(out, 'covers', filename));
      covers[lang] = `covers/${filename}`;
      break;
    }
    if (!covers[lang]) {
      const key = art?.covers[lang]?.object_key || imported?.sources[lang]?.object_key;
      if (key) {
        const filename = `${game.idx}-${lang}${path.extname(key)}`;
        const target = path.join(out, 'covers', filename);
        try {
          try { await access(target); } catch {
            const response = await fetch(`https://assets.kitor.click/${key}`, { signal: AbortSignal.timeout(30000) });
            if (!response.ok) throw Error(`HTTP ${response.status}`);
            if (!response.headers.get('content-type')?.startsWith('image/')) throw Error('Expected image');
            await writeFile(target, Buffer.from(await response.arrayBuffer()));
          }
          covers[lang] = `covers/${filename}`;
        } catch (error) { console.warn(`Cover ${game.idx}/${lang}: ${error.message}`); }
      }
    }
  }
  results.set(game.idx, { ...game, covers });
}
}
await Promise.all(Array.from({ length: 6 }, worker));
games.push(...metadata.map(game => results.get(game.idx)));
await writeFile(path.join(out, 'data.json'), JSON.stringify(games));
for (const file of ['index.html', 'gallery.js', 'style.css']) await copyFile(path.join(here, file), path.join(out, file));
console.log(`Built ${games.length} games; ${games.filter(g => g.covers.he || g.covers.en).length} with local covers → ${out}`);
