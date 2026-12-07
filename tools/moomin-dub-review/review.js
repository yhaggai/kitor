"use strict";

const get = (id) => document.getElementById(id);
const player = get("audio");
const controls = ["query", "speaker", "mapping"].map(get);
const audioExtension = /\.(mp3|wav|ogg|opus|m4a|aac|flac|webm|aiff?)$/i;
const collator = new Intl.Collator(undefined, { numeric: true });
const catalog = JSON.parse(get("catalog").textContent);
const generated = JSON.parse(get("generated-clips").textContent);

const safeMediaUrl = (value) => {
  if (!value) return undefined;
  try {
    const parsed = new URL(value, window.location.href);
    return (parsed.protocol === "http:" || parsed.protocol === "https:") ? parsed.href : undefined;
  } catch {
    return undefined;
  }
};

let clips = [];
let visible = [];
let selected;
let audioUrl;

const plainText = (text) => {
  let value = String(text ?? "");
  let previous;
  do {
    previous = value;
    value = value.replace(/<[^>]+>/g, "");
  } while (value !== previous);
  return value;
};
const normalize = (text) => text.normalize("NFD").replace(/[\u0591-\u05c7]/g, (char) =>
  /\p{M}/u.test(char) ? "" : char
).toLowerCase();

function catalogIndex(rows) {
  const byName = new Map();
  for (const row of rows ?? []) {
    const [, , index] = JSON.parse(row.path);
    const key = clipKey(`${row.scene}-${index}`);
    byName.set(key, byName.has(key) ? null : row);
  }
  return byName;
}

function clipKey(name) {
  return name.replace(audioExtension, "").replace(/^dialogue_/i, "")
    .replace(/__(\d+)$/, "-$1").toLowerCase();
}

function renderList() {
  const query = normalize(get("query").value.trim());
  const speaker = get("speaker").value;
  const mapping = get("mapping").value;
  visible = clips.filter((clip) =>
    (!speaker || clip.row?.speaker === speaker) &&
    (!mapping || (mapping === "linked") === Boolean(clip.row)) &&
    clip.search.includes(query)
  );
  const list = document.createDocumentFragment();
  for (const clip of visible) {
    const button = document.createElement("button");
    button.className = "clip";
    button.setAttribute("aria-current", String(clip === selected));
    const title = document.createElement("span");
    title.dir = "auto";
    title.textContent = clip.row ? plainText(clip.row.he_pointed || clip.row.he_unpointed) : clip.name;
    const detail = document.createElement("small");
    detail.dir = "auto";
    detail.textContent = clip.row ? `${clip.row.speaker} · ${clip.name}` : clip.path;
    button.append(title, detail);
    button.addEventListener("click", () => selectClip(clip, true));
    list.append(button);
  }
  if (!visible.length && clips.length) {
    list.append("לא נמצאו הקלטות שתואמות לסינון.");
  }
  get("clips").replaceChildren(list);
  const index = visible.indexOf(selected);
  get("previous").disabled = index <= 0;
  get("next").disabled = index < 0 || index >= visible.length - 1;
}

function selectClip(clip, play = false) {
  if (clip !== selected || !clip) {
    player.pause();
    player.removeAttribute("src");
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    audioUrl = clip?.file ? URL.createObjectURL(clip.file) : undefined;
    if (clip) {
      const source = audioUrl || safeMediaUrl(clip.url);
      if (source) player.src = source;
    }
    player.load();
    player.playbackRate = Number(get("speed").value);
  }
  selected = clip;
  get("title").textContent = clip?.row?.speaker || (clip ? "הקלטה" : "בחרו הקלטה");
  get("filename").textContent = clip?.path ?? "";
  get("translation").textContent = plainText(clip?.row?.he_pointed || clip?.row?.he_unpointed || "");
  get("translation").hidden = !clip?.row;
  get("copy-translation").hidden = !get("translation").textContent;
  get("copy-status").textContent = "";
  get("original").textContent = plainText(clip?.row?.en ?? "");
  get("feedback").textContent = "";
  renderList();
  if (!play || !clip) return;
  if (player.readyState) player.currentTime = 0;
  player.play().catch((error) => {
    if (selected === clip && error.name !== "AbortError") {
      get("feedback").textContent = "הדפדפן לא הצליח לנגן את הקובץ.";
    }
  });
}

function loadClips(entries) {
  const index = catalogIndex(catalog);
  clips = entries.map(({ file, path, url }) => {
    const name = path.split(/[\\/]/).pop();
    const row = index.get(clipKey(name));
    const search = normalize([path, row?.scene, row?.speaker, row?.he_unpointed, row?.he_pointed, row?.en].join(" "));
    return { file, name, path, url, row, search };
  }).sort((first, second) => collator.compare(first.path, second.path));
  const speakers = [...new Set(clips.map((clip) => clip.row?.speaker).filter(Boolean))].sort();
  get("speaker").replaceChildren(new Option("כל הדמויות", ""), ...speakers.map((speaker) =>
    new Option(speaker, speaker)
  ));
  for (const control of controls) control.value = "";
  const linked = clips.filter((clip) => clip.row).length;
  get("status").textContent = clips.length
    ? `${clips.length} הקלטות · ${linked} משויכות לשורות`
    : "לא נמצאו קובצי שמע בתיקייה.";
  selectClip(clips[0]);
}

get("folder").addEventListener("change", (event) => {
  if (!event.target.files.length) return;
  const files = Array.from(event.target.files)
    .filter((file) => audioExtension.test(file.name) || file.type.startsWith("audio/"));
  loadClips(files.map((file) => ({ file, path: file.webkitRelativePath || file.name })));
});
function loadGenerated() {
  get("folder").value = "";
  loadClips(generated.map(({ file, url }) => ({ path: file, url })));
}
get("generated").addEventListener("click", loadGenerated);
get("translation").addEventListener("click", () => {
  if (selected) selectClip(selected, true);
});
get("copy-translation").addEventListener("click", async () => {
  const clip = selected;
  try {
    await navigator.clipboard.writeText(get("translation").textContent);
    if (selected === clip) get("copy-status").textContent = "הטקסט הועתק.";
  } catch {
    if (selected === clip) get("copy-status").textContent = "לא ניתן להעתיק ללוח.";
  }
});
for (const control of controls) control.addEventListener("input", renderList);
get("speed").addEventListener("change", (event) => {
  player.playbackRate = Number(event.target.value);
});
function step(offset) {
  const index = visible.indexOf(selected);
  const clip = visible[index + offset];
  if (index >= 0 && clip) selectClip(clip, true);
}
get("previous").addEventListener("click", () => step(-1));
get("next").addEventListener("click", () => step(1));
player.addEventListener("ended", () => {
  if (get("continuous").checked) step(1);
});
player.addEventListener("error", () => {
  if (selected && player.error) {
    get("feedback").textContent = "הדפדפן לא הצליח לקרוא את קובץ השמע.";
  }
});
loadGenerated();
