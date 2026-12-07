const $ = id => document.getElementById(id);
const games = await fetch('data.json').then(r => { if (!r.ok) throw Error('Unable to load catalog'); return r.json(); }).catch(() => { $('count').textContent = 'טעינת הקטלוג נכשלה. רעננו את הדף.'; return []; });
const node = (tag, text, cls) => { const el = document.createElement(tag); if (text) el.textContent = text; if (cls) el.className = cls; return el; };
const cover = game => game.covers[$('language').value] || game.covers.he || game.covers.en;
function image(game) {
  const frame = node('div', '', 'cover');
  frame.append(node('span', game.name_he || game.name_en, 'placeholder'));
  if (cover(game)) { const img = node('img'); img.src = cover(game); img.alt = game.name_he || game.name_en; img.loading = 'lazy'; img.addEventListener('error', () => img.remove()); frame.append(img); }
  return frame;
}
function link(label, url) {
  try { if (!['http:', 'https:'].includes(new URL(url).protocol)) return null; } catch { return null; }
  const a = node('a', label); a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a;
}
function show(game) {
  const content = $('detail-content'); content.replaceChildren(image(game));
  const text = node('div', '', 'detail-text'); text.append(node('p', `מס׳ ${String(game.idx).padStart(3, '0')}`, 'eyebrow'), node('h2', game.name_he || game.name_en), node('p', game.name_en, 'english'));
  if (game.original_release_date) text.append(node('p', `יציאה מקורית: ${game.original_release_date}`));
  if (game.vm) text.append(node('p', `מנוע: ${game.vm}`));
  if (game.vm_notes) text.append(node('p', game.vm_notes));
  text.append(node('p', game.description || 'אין תיאור זמין.', 'description'));
  const links = node('div', '', 'links');
  const urls = [...new Set([...(game.patch_links || []), game.patch_link].filter(v => typeof v === 'string'))];
  for (const [i, url] of urls.entries()) { const a = link(`הורדת תרגום ${i + 1}`, url); if (a) links.append(a); }
  if (game.patch_link && !/^https?:/.test(game.patch_link)) text.append(node('p', game.patch_link));
  const source = link('הפוסט המקורי ↗', game.facebook_post); if (source) links.append(source);
  for (const url of game.other_links || []) { const a = link('קישור נוסף ↗', url); if (a) links.append(a); }
  text.append(links); content.append(text); $('details').showModal();
}
function render() {
  const query = $('search').value.trim().toLocaleLowerCase();
  const filtered = games.filter(g => `${g.name_he} ${g.name_en}`.toLocaleLowerCase().includes(query) && (!$('only-covers').checked || cover(g)));
  if ($('sort').value === 'title') filtered.sort((a,b) => a.name_he.localeCompare(b.name_he, 'he'));
  if ($('sort').value === 'year') filtered.sort((a,b) => (b.original_release_date || '').localeCompare(a.original_release_date || ''));
  $('grid').replaceChildren(...filtered.map(game => { const button = node('button', '', 'card'); button.append(image(game), node('h2', game.name_he || game.name_en), node('p', game.name_en, 'english'), node('span', game.original_release_date?.slice(0,4) || 'ללא שנת יציאה', 'year')); button.addEventListener('click', () => show(game)); return button; }));
  $('count').textContent = `${filtered.length} מתוך ${games.length} משחקים · ${games.filter(g => cover(g)).length} עם קופסאות מקומיות`;
  $('empty').hidden = filtered.length > 0;
}
for (const id of ['search','sort','language','only-covers']) $(id).addEventListener('input', render);
$('close').addEventListener('click', () => $('details').close());
$('details').addEventListener('click', e => { if (e.target === $('details')) { const r = $('details').getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) $('details').close(); } });
render();
