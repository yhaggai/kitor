import { useTranslation } from "@kitor/ui";
import { invoke } from "@tauri-apps/api/core";
import { confirm } from "@tauri-apps/plugin-dialog";
import { openUrl } from "@tauri-apps/plugin-opener";
import { Redo2, Search, Square, Undo2, Volume2 } from "lucide-react";
import { type CSSProperties, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  carryNiqqud,
  reconcileTranslationVariants,
  removeHebrewMarks,
  setTranslationCell,
  unpointHebrew,
} from "@/lib/translationVariants";
import { type Contributor, useContributor } from "@/store/contributor";
import type { ContributionCatalog } from "./TranslationContributionButton";
import styles from "./TranslationEditor.module.css";

type Row = {
  key: string;
  character: string;
  context: string;
  english: string;
  hebrew: string;
  variant: string | null;
};
type Draft = {
  source_warning?: string | null;
  base_sha: string;
  base_branch: string;
  rows: Row[];
  edits: Record<string, string>;
  revision: number;
};
type Preview = {
  digest: string;
  revision: number;
  changes: {
    key: string;
    english: string;
    context: string;
    variant: string | null;
    before: string;
    after: string;
  }[];
};
const hasNiqqud = /[\u05b0-\u05bc\u05c1\u05c2\u05c7]/u;

function normalizeSearchText(text: string) {
  return text.replace(/[\u0591-\u05bd\u05bf\u05c1\u05c2\u05c4\u05c5\u05c7]/gu, "").toLowerCase();
}

const hebrewLetter = /[א-ת][\u0591-\u05bd\u05bf\u05c1\u05c2\u05c4\u05c5\u05c7]*/gu;
const hebrewWord = new RegExp(`(?:${hebrewLetter.source})+`, "gu");
const wordOrOtherText = new RegExp(`${hebrewWord.source}|[^א-ת]+`, "gu");
type NakdanWord = { word: string; options: string[] | null };

function PronunciationButton({
  text,
  onError,
}: {
  text: string;
  onError: (message: string) => void;
}) {
  const { t } = useTranslation();
  const active = useRef<SpeechSynthesisUtterance | null>(null);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    return () => {
      if (active.current) {
        active.current = null;
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  function toggle() {
    const synth = window.speechSynthesis;
    const voice = synth?.getVoices().find((v) => /^(he|iw)(-|_|$)/i.test(v.lang));
    if (!voice || !window.SpeechSynthesisUtterance) {
      onError("Hebrew speech is unavailable. Check your device’s Hebrew voices.");
      return;
    }
    synth.cancel();
    if (playing) {
      active.current = null;
      setPlaying(false);
      return;
    }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    active.current = utterance;
    onError("");
    setPlaying(true);
    function finish() {
      if (active.current !== utterance) return;
      active.current = null;
      setPlaying(false);
    }
    utterance.onend = finish;
    utterance.onerror = (event) => {
      if (active.current === utterance && !["canceled", "interrupted"].includes(event.error)) {
        onError("Could not play the Hebrew pronunciation.");
      }
      finish();
    };
    synth.speak(utterance);
  }
  const label = t(playing ? "Stop playback" : "Listen to pronunciation");
  return (
    <Button variant="outline" size="sm" onClick={toggle} aria-label={label} title={label}>
      {playing ? <Square size={16} /> : <Volume2 size={16} />}
    </Button>
  );
}

export default function TranslationEditor({
  onClose,
  contributor,
  catalog,
}: {
  onClose: () => void;
  contributor: Contributor;
  catalog: ContributionCatalog;
}) {
  const { t, language } = useTranslation();
  const catalogId = catalog.id;
  const drifter = catalogId === "drifter" || catalogId === "drifter-logical";
  const paired = catalog.editable.length === 2;
  const [draft, setDraft] = useState<Draft | null>(null);
  const [selected, setSelected] = useState("");
  const [limit, setLimit] = useState(100);
  const [textSizeOffset, setTextSizeOffset] = useState(0);
  const [wordOffset, setWordOffset] = useState<number | null>(null);
  const [nikudMode, setNikudMode] = useState(false);
  type Edit = { row: Row; cells: { row: Row; before: string; after: string }[] };
  const undo = useRef<Edit[]>([]);
  const redo = useRef<Edit[]>([]);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [search, setSearch] = useState("");
  const [changedOnly, setChangedOnly] = useState(false);
  const [message, setMessage] = useState("Loading translation…");
  const [error, setError] = useState("");
  const [sessionExpired, setSessionExpired] = useState(false);
  const { pending: signingIn, error: signInError, signIn, cancel: cancelSignIn } = useContributor();
  const [speechError, setSpeechError] = useState("");
  const [closeError, setCloseError] = useState("");
  const [busy, setBusy] = useState(false);
  const [emailOptIn, setEmailOptIn] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [botReady, setBotReady] = useState(false);
  const [botMessage, setBotMessage] = useState("Checking the local contribution bot…");
  const [botError, setBotError] = useState("");
  const [pr, setPr] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const revision = useRef(0),
    latest = useRef<Record<string, string>>({});
  const queue = useRef<Promise<void>>(Promise.resolve());
  const mounted = useRef(true);
  const generation = useRef(0);
  const checkBot = useCallback(async () => {
    setBotReady(false);
    setBotError("");
    try {
      const status = await invoke<{ configured: boolean; catalogs: string[] }>(
        "contribution_bot_status"
      );
      const supported = catalogId === "drifter" || status.catalogs.includes(catalogId);
      setBotReady(status.configured && supported);
      setBotMessage(
        !supported
          ? "The contribution service does not yet accept this catalog."
          : status.configured
            ? "The bot is ready to open a draft PR."
            : "The local bot is running. Its GitHub App credentials still need to be configured."
      );
    } catch (e) {
      setBotError(String(e));
    }
  }, [catalogId]);
  // Save every committed cell edit through one ordered queue. Stale writes cannot win.
  const persist = useCallback(
    (next: Record<string, string>) => {
      const current = ++generation.current;
      setSaved(false);
      setMessage("Saving draft…");
      queue.current = queue.current
        .catch(() => {})
        .then(async () => {
          if (current !== generation.current) return;
          const rev = await invoke<number>("save_translation_draft", {
            contributorId: contributor.id,
            catalogId,
            revision: revision.current,
            edits: next,
          });
          revision.current = rev;
          if (mounted.current && current === generation.current) {
            setSaved(true);
            setMessage("Saved on this computer");
            setError("");
            setCloseError("");
          }
        });
      void queue.current.catch((e) => {
        if (mounted.current) {
          setError(String(e));
          setMessage("Draft not saved — keep the editor open");
        }
      });
    },
    [catalogId, contributor.id]
  );
  useEffect(() => {
    mounted.current = true;
    window.speechSynthesis?.getVoices();
    void invoke<Draft>("open_translation_draft", { contributorId: contributor.id, catalogId })
      .then((d) => {
        if (!mounted.current) return;
        revision.current = d.revision;
        const next = paired ? reconcileTranslationVariants(d.rows, d.edits) : d.edits;
        latest.current = next;
        setDraft(d);
        setEdits(next);
        if (next !== d.edits) {
          persist(next);
        } else {
          setSaved(true);
          setMessage("Saved on this computer");
        }
      })
      .catch((e) => setError(String(e)));
    void checkBot();
    return () => {
      mounted.current = false;
    };
  }, [catalogId, checkBot, contributor.id, paired, persist]);

  const [withNiqqud, setWithNiqqud] = useState(false);
  const lines = useMemo(() => {
    const rows = draft?.rows ?? [];
    // Paired catalogs emit the regular and pointed cells consecutively for each source line.
    return rows
      .filter((_, index) => !paired || index % 2 === 0)
      .map((regular, index) => ({
        regular,
        pointed: paired ? rows[index * 2 + 1] : undefined,
      }));
  }, [draft, paired]);
  const filtered = useMemo(() => {
    const query = normalizeSearchText(search.trim());
    return lines.filter(({ regular, pointed }) =>
      [regular, pointed].some(
        (row) =>
          row &&
          (!changedOnly || row.key in edits) &&
          (!query ||
            [
              row.key,
              row.character,
              row.context,
              row.english,
              row.hebrew,
              edits[row.key],
              row.variant,
            ].some((field) => field && normalizeSearchText(field).includes(query)))
      )
    );
  }, [lines, edits, changedOnly, search]);
  const lineIndex = Math.max(
    0,
    filtered.findIndex(({ regular }) => regular.key === selected)
  );
  const visibleLimit = Math.max(limit, lineIndex + 1);
  const line = filtered[lineIndex];
  const row = (withNiqqud && line?.pointed) || line?.regular;
  const list = useRef<HTMLElement>(null);
  const correction = useRef<HTMLTextAreaElement>(null);
  function selectLine(index: number) {
    const target = filtered[index];
    if (!target) return;
    setSelected(target.regular.key);
    setLimit((limit) => Math.max(limit, index + 1));
    setWordOffset(null);
    setSpeechError("");
  }
  const value = row ? (edits[row.key] ?? row.hebrew) : "";
  const readings = useMemo(() => {
    const index = new Map<string, Set<string>>();
    for (const item of draft?.rows ?? []) {
      for (const [word] of item.hebrew.matchAll(hebrewWord)) {
        if (!hasNiqqud.test(word)) continue;
        const key = word.replace(/\p{M}/gu, "");
        if (!index.has(key)) index.set(key, new Set());
        index.get(key)?.add(word.normalize());
      }
    }
    return index;
  }, [draft]);
  function applyEdit(change: Edit, direction: "before" | "after") {
    const next = { ...latest.current };
    for (const cell of change.cells) {
      setTranslationCell(next, cell.row, cell[direction]);
    }
    latest.current = next;
    setEdits(next);
    persist(next);
  }
  function update(row: Row, after: string) {
    const current = (cell: Row) => latest.current[cell.key] ?? cell.hebrew;
    const cells = [{ row, before: current(row), after }];
    if (line?.pointed) {
      const { regular, pointed } = line;
      if (row.key === regular.key) {
        // The niqqud picker also works from the regular view.
        const plain = unpointHebrew(after);
        const pointedText = current(pointed);
        cells[0].after = plain;
        cells.push({
          row: pointed,
          before: pointedText,
          after: carryNiqqud(after, pointedText),
        });
      } else {
        cells.push({ row: regular, before: current(regular), after: unpointHebrew(after) });
      }
    }
    if (cells.every((cell) => cell.before === cell.after)) return;
    const change = { row, cells };
    undo.current.push(change);
    if (undo.current.length > 100) undo.current.shift();
    redo.current = [];
    applyEdit(change, "after");
  }
  function history(backward: boolean) {
    const change = (backward ? undo : redo).current.pop();
    if (!change) return;
    (backward ? redo : undo).current.push(change);
    applyEdit(change, backward ? "before" : "after");
    const target = lines.find(
      ({ regular, pointed }) => regular.key === change.row.key || pointed?.key === change.row.key
    );
    setSelected(target?.regular.key ?? change.row.key);
    setWithNiqqud(target?.pointed?.key === change.row.key);
    setWordOffset(null);
  }
  const words = Array.from(value.matchAll(wordOrOtherText));
  const word = words.find((match) => match.index === wordOffset && /^[א-ת]/u.test(match[0]))?.[0];
  const requestText = word ? removeHebrewMarks(value) : "";
  const [nakdan, setNakdan] = useState<{ text: string; words: NakdanWord[] | null }>();
  useEffect(() => {
    if (!requestText) return;
    let active = true;
    invoke<NakdanWord[]>("suggest_translation_niqqud", { text: requestText })
      .then((words) => {
        if (active) setNakdan({ text: requestText, words });
      })
      .catch(() => {
        if (active) setNakdan({ text: requestText, words: null });
      });
    return () => {
      active = false;
    };
  }, [requestText]);

  const unpointed = word ? removeHebrewMarks(word) : "";
  const contextualOptions = useMemo(() => {
    if (!nakdan?.words || nakdan.text !== requestText) return [];
    const inputWords = Array.from(requestText.matchAll(hebrewWord), ([token]) => token);
    const responseWords = nakdan.words.flatMap(({ word, options }) => {
      const tokens = Array.from(word.matchAll(hebrewWord), ([token]) => removeHebrewMarks(token));
      return tokens.map((token) => ({
        token,
        options: tokens.length === 1 ? (options ?? []) : [],
      }));
    });
    if (
      responseWords.length !== inputWords.length ||
      responseWords.some(({ token }, index) => token !== inputWords[index])
    )
      return [];
    return responseWords.map(({ options }) => options);
  }, [nakdan, requestText]);
  const selectedWordIndex = words.filter(
    ({ 0: token, index }) => wordOffset !== null && index < wordOffset && /^[א-ת]/u.test(token)
  ).length;
  const options = Array.from(
    new Set(
      [
        ...(contextualOptions[selectedWordIndex] ?? []).map((option) => option.replace(/\|/g, "")),
        ...(readings.get(unpointed) ?? []),
      ].map((option) => option.normalize())
    )
  ).filter((option) => option !== word?.normalize() && removeHebrewMarks(option) === unpointed);
  const fileInput = useRef<HTMLInputElement>(null);
  const transferCsv = async (file?: File) => {
    if (!draft || busy) return;
    setBusy(true);
    setError("");
    try {
      await queue.current;
      const args = { contributorId: contributor.id, catalogId };
      if (file) {
        if (file.size > 27_200_000) throw new Error(t("Translation CSV exceeds size limit"));
        if (
          Object.keys(latest.current).length &&
          !(await confirm(t("Replace your draft corrections with those in this CSV?")))
        )
          return;
        const csv = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
        const [rev, next] = await invoke<[number, Record<string, string>]>(
          "import_translation_csv",
          {
            ...args,
            revision: revision.current,
            csv,
          }
        );
        revision.current = rev;
        const synchronized = paired ? reconcileTranslationVariants(draft.rows, next) : next;
        latest.current = synchronized;
        setEdits(synchronized);
        undo.current = [];
        redo.current = [];
        setWordOffset(null);
        if (synchronized !== next) {
          persist(synchronized);
          await queue.current;
        }
        setSaved(true);
        setMessage("CSV imported and draft saved");
      } else if (await invoke<boolean>("export_translation_csv", args)) {
        setMessage("CSV exported");
      }
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  };
  const review = async () => {
    setBusy(true);
    setError("");
    setCloseError("");
    try {
      await queue.current;
      const p = await invoke<Preview>("preview_translation_submission", {
        contributorId: contributor.id,
        catalogId,
      });
      setPreview(p);
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  };
  const submit = async () => {
    if (!preview || sessionExpired) return;
    setBusy(true);
    setError("");
    setCloseError("");
    try {
      const result = await invoke<{ url: string; existing: boolean; updated?: boolean }>(
        "submit_translation_draft",
        {
          contributorId: contributor.id,
          catalogId,
          revision: preview.revision,
          digest: preview.digest,
          emailOptIn,
        }
      );
      setPr(result.url);
      setMessage(
        result.updated
          ? "Corrections added to your open pull request"
          : result.existing
            ? "This submission already has a pull request"
            : "Draft pull request created"
      );
    } catch (e) {
      const reason = String(e);
      if (
        reason === "Your session expired. Sign in again" ||
        reason === "Sign in with Google to contribute"
      ) {
        setSessionExpired(true);
      } else {
        setError(reason);
        void checkBot();
      }
    } finally {
      setBusy(false);
    }
  };
  const signInAgain = async () => {
    const user = await signIn();
    if (user?.id === contributor.id) setSessionExpired(false);
  };
  const close = async () => {
    if (busy) return;
    try {
      await queue.current;
      onClose();
    } catch (e) {
      setCloseError(String(e));
    }
  };
  const count = Object.keys(edits).length;
  const reviewLabel = (total: number) =>
    t(total === 1 ? "Review {0} correction" : "Review {0} corrections", [total]);
  return (
    <Dialog
      open
      onOpenChange={(value) => {
        if (!value) void close();
      }}
    >
      <DialogContent
        dir={language === "he" ? "rtl" : "ltr"}
        className={styles.translationEditor}
        style={{ "--translation-text-size-offset": `${textSizeOffset}px` } as CSSProperties}
        onKeyDown={(event) => {
          if (
            !line ||
            busy ||
            preview ||
            event.nativeEvent.isComposing ||
            event.ctrlKey ||
            event.metaKey ||
            event.shiftKey
          )
            return;
          const inList = list.current?.contains(event.target as Node);
          if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
          if (!inList && !event.altKey) return;
          event.preventDefault();
          const index = lineIndex + (event.key === "ArrowDown" ? 1 : -1);
          if (!filtered[index]) return;
          const editing = event.target === correction.current;
          selectLine(index);
          requestAnimationFrame(() => {
            const active = list.current?.querySelector<HTMLButtonElement>(
              'button[aria-current="true"]'
            );
            active?.scrollIntoView({ block: "nearest" });
            if (inList) active?.focus();
            if (editing) correction.current?.focus();
          });
        }}
        onInteractOutside={(e) => e.preventDefault()}
      >
        <div className={styles.translationHeading}>
          <div>
            <span className={styles.translationEyebrow}>
              {t("COMMUNITY TRANSLATIONS · EXPERIMENT")}
            </span>
            <DialogTitle>
              {drifter
                ? t("The Drifter — improve the Hebrew translation")
                : t("{0} — improve the Hebrew translation", [catalog.title])}
            </DialogTitle>
            <DialogDescription>
              {catalog.game === "undertale" && <>{t(catalog.label)} · </>}
              {t("Find a line, edit your correction, then review and send a draft pull request.")}
            </DialogDescription>
          </div>
          <div className={styles.translationFontControls}>
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-label={t("Decrease text size")}
              title={t("Decrease text size")}
              disabled={textSizeOffset <= -4}
              onClick={() => setTextSizeOffset((size) => Math.max(-4, size - 2))}
            >
              A−
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-label={t("Increase text size")}
              title={t("Increase text size")}
              disabled={textSizeOffset >= 12}
              onClick={() => setTextSizeOffset((size) => Math.min(12, size + 2))}
            >
              A+
            </Button>
          </div>
        </div>
        <p className={styles.translationNotice}>
          {t(
            catalogId === "drifter"
              ? "This first POC edits Drifter’s stored text format: Hebrew is in display order. It does not install a patch or publish a release."
              : paired
                ? "Edit Hebrew in normal reading order. Wording changes sync between both versions."
                : "Edit Hebrew in normal reading order."
          )}
        </p>
        {speechError && !preview && (
          <p role="alert" className={styles.translationError}>
            {t(speechError)}
          </p>
        )}
        {(error || closeError) && (
          <p role="alert" className={styles.translationError}>
            {closeError
              ? t("Could not save the draft: {0}. Fix the correction before closing.", [closeError])
              : error}
          </p>
        )}
        {sessionExpired && (
          <div className="space-y-2">
            <p role="alert" className={styles.translationError}>
              {t("Your session expired. Sign in again to send your corrections.")}
            </p>
            {signInError && <p role="alert">{t(signInError)}</p>}
            {signingIn ? (
              <>
                <output>{t("Finish signing in in your browser…")}</output>{" "}
                <Button variant="outline" onClick={() => void cancelSignIn()}>
                  {t("Cancel sign-in")}
                </Button>
              </>
            ) : (
              <Button onClick={() => void signInAgain()}>{t("Sign in again")}</Button>
            )}
          </div>
        )}
        {draft?.source_warning && (
          <p role="status" className={styles.translationError}>
            {t("Showing the saved source snapshot.")} {t(draft.source_warning)}
          </p>
        )}
        {draft && !preview && (
          <>
            <div className={styles.translationToolbar}>
              <label className={styles.translationSearch}>
                <Search size={16} />
                <input
                  aria-label={t("Search subtitles")}
                  placeholder={t("Search English, Hebrew, speaker or scene…")}
                  value={search}
                  onChange={(e) => {
                    const nextSearch = e.target.value;
                    setSearch(nextSearch);
                    setWordOffset(null);
                    setLimit(100);
                    if (search.trim() && !nextSearch.trim() && selected) {
                      requestAnimationFrame(() => {
                        list.current
                          ?.querySelector('button[aria-current="true"]')
                          ?.scrollIntoView({ block: "nearest" });
                      });
                    }
                  }}
                />
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={changedOnly}
                  onChange={(e) => {
                    setChangedOnly(e.target.checked);
                    setWordOffset(null);
                  }}
                />{" "}
                {t("Only my changes ({0})", [count])}
              </label>
              <Button
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={() => void transferCsv()}
              >
                {t("Export CSV")}
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={() => fileInput.current?.click()}
              >
                {t("Import CSV")}
              </Button>
              <input
                hidden
                ref={fileInput}
                type="file"
                accept=".csv,text/csv"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (file) void transferCsv(file);
                }}
              />
              <Button
                variant="outline"
                size="sm"
                disabled={busy || !undo.current.length}
                onClick={() => history(true)}
                aria-label={t("Undo edit")}
              >
                <Undo2 size={16} />
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={busy || !redo.current.length}
                onClick={() => history(false)}
                aria-label={t("Redo edit")}
              >
                <Redo2 size={16} />
              </Button>
            </div>
            <div className={styles.translationWorkspace}>
              <aside
                ref={list}
                className={styles.translationLines}
                aria-label={t("Translation lines")}
              >
                {filtered.slice(0, visibleLimit).map(({ regular: item, pointed }, index) => (
                  <button
                    type="button"
                    key={item.key}
                    aria-current={index === lineIndex}
                    onClick={() => selectLine(index)}
                  >
                    <small>
                      {[item.character, item.context].filter(Boolean).join(" · ")}{" "}
                      {(item.key in edits || (pointed && pointed.key in edits)) && "✎"}
                    </small>
                    <span dir="auto">
                      {item.english || edits[item.key] || item.hebrew || item.key}
                    </span>
                  </button>
                ))}
                {filtered.length > visibleLimit && (
                  <Button variant="outline" onClick={() => setLimit(visibleLimit + 100)}>
                    {t("Show more lines")}
                  </Button>
                )}
                {!filtered.length && <p>{t("No matching lines")}</p>}
              </aside>
              {row && (
                <section className={styles.translationLineDetail}>
                  {line.pointed && (
                    <div className={styles.translationWordActions}>
                      {[false, true].map((pointed) => (
                        <Button
                          key={String(pointed)}
                          size="sm"
                          variant={withNiqqud === pointed ? "default" : "outline"}
                          aria-pressed={withNiqqud === pointed}
                          onClick={() => {
                            setWithNiqqud(pointed);
                            setWordOffset(null);
                            setSpeechError("");
                          }}
                        >
                          {t(pointed ? "Hebrew with niqqud" : "Regular Hebrew")}
                        </Button>
                      ))}
                    </div>
                  )}
                  <small>{t("↑ ↓ in the list · Alt + ↑ ↓ while editing")}</small>
                  <small>
                    {[row.character, row.variant && t(row.variant), row.context]
                      .filter(Boolean)
                      .join(" · ")}
                  </small>
                  {row.english && (
                    <div>
                      <strong>{t("English")}</strong>
                      <p dir="auto">{row.english}</p>
                    </div>
                  )}
                  <label>
                    {t("Your correction ✎")}
                    <textarea
                      ref={correction}
                      dir="rtl"
                      value={value}
                      disabled={busy}
                      maxLength={8000}
                      onChange={(e) => {
                        setWordOffset(null);
                        update(row, e.target.value);
                      }}
                    />
                  </label>
                  {value !== row.hebrew && (
                    <details>
                      <summary>{t("Current Hebrew")}</summary>
                      <p dir="rtl">{row.hebrew}</p>
                    </details>
                  )}
                  {catalogId !== "drifter" && (
                    <div className={styles.translationWordActions}>
                      <Button
                        variant="outline"
                        size="sm"
                        aria-pressed={nikudMode}
                        onClick={() => {
                          setNikudMode(!nikudMode);
                          setWordOffset(null);
                        }}
                      >
                        {t("Choose niqqud")}
                      </Button>
                      {hasNiqqud.test(value) && (
                        <PronunciationButton key={value} text={value} onError={setSpeechError} />
                      )}
                    </div>
                  )}
                  {nikudMode && catalogId !== "drifter" && (
                    <>
                      <small>
                        {t(
                          "Selecting a word sends this line to Dicta for contextual niqqud suggestions."
                        )}
                      </small>
                      <div dir="rtl" className={styles.translationWords}>
                        {words.map(({ 0: token, index }) =>
                          /^[א-ת]/u.test(token) ? (
                            <button
                              type="button"
                              key={index}
                              aria-pressed={index === wordOffset}
                              onClick={() => setWordOffset(index)}
                            >
                              {token}
                            </button>
                          ) : (
                            token
                          )
                        )}
                      </div>
                      {word && wordOffset !== null && (
                        <>
                          <div className={styles.translationWordActions} dir="rtl">
                            {options.map((option) => (
                              <Button
                                key={option}
                                disabled={busy}
                                variant="outline"
                                onClick={() =>
                                  update(
                                    row,
                                    value.slice(0, wordOffset) +
                                      option +
                                      value.slice(wordOffset + word.length)
                                  )
                                }
                              >
                                {option}
                              </Button>
                            ))}
                          </div>
                          {nakdan?.text !== requestText ? (
                            <small role="status">{t("Looking up niqqud in Dicta…")}</small>
                          ) : nakdan.words === null ? (
                            <small role="status">
                              {t("Dicta niqqud suggestions are unavailable.")}
                            </small>
                          ) : options.length === 0 ? (
                            <small role="status">{t("No alternate niqqud for this word.")}</small>
                          ) : null}
                        </>
                      )}
                    </>
                  )}
                </section>
              )}
            </div>
          </>
        )}
        {preview && !pr && (
          <div className={styles.translationReview}>
            <h3>{reviewLabel(preview.changes.length)}</h3>
            <p>
              {t(
                "Your changes will be public on GitHub. Kitor adds them to your open draft pull request for this translation, or opens a new draft if needed."
              )}
            </p>
            {drifter && (
              <>
                <label className={styles.translationEmailOptIn}>
                  <input
                    type="checkbox"
                    checked={emailOptIn}
                    disabled={busy}
                    onChange={(event) => setEmailOptIn(event.target.checked)}
                  />
                  {t("Email me when my contribution is approved and included in a patch.")}
                </label>
                <p className={styles.translationEmailDisclosure}>
                  {t(
                    "Optional. You can contribute without emails. If selected, Kitor stores your verified Google email privately and uses Resend to deliver these updates. Each email includes a link to stop contribution emails. Selecting this again resumes emails for this new contribution."
                  )}
                </p>
              </>
            )}
            {preview.changes.map((change) => (
              <article key={change.key}>
                <p>
                  {change.english || change.context}
                  {change.variant && " · " + t(change.variant)}
                </p>
                <div className={styles.translationBefore} dir="auto">
                  − {change.before}
                </div>
                <div className={styles.translationAfter} dir="auto">
                  + {change.after}
                </div>
              </article>
            ))}
            {!pr && (
              <div className={styles.translationAuth}>
                <h3>{t("Contributing as {0}", [contributor.name])}</h3>
                <p>
                  {t("Public contributor ID: {0}. Your email stays private.", [contributor.id])}
                </p>
                <p>
                  {t(
                    "No GitHub sign-in or repository access is needed from you. The bot posts your reviewed corrections as a public draft PR."
                  )}
                </p>
                <p>{botError || t(botMessage)}</p>
                <Button variant="outline" disabled={busy} onClick={() => void checkBot()}>
                  {t("Check connection")}
                </Button>
              </div>
            )}
          </div>
        )}
        {pr && (
          <section
            className={styles.translationCelebration}
            aria-labelledby="contribution-success-title"
          >
            <div className={styles.translationConfetti} aria-hidden="true">
              {Array.from({ length: 48 }, (_, i) => (
                <i
                  // biome-ignore lint/suspicious/noArrayIndexKey: Fixed decorative particles never reorder.
                  key={`confetti-${i}`}
                  style={
                    {
                      "--x": `${(i * 37) % 100}%`,
                      "--delay": `${(i % 8) * 0.09}s`,
                      "--drift": `${((i * 23) % 160) - 80}px`,
                      "--color": ["#efb667", "#83e6bb", "#a69aff", "#83ccff", "#ff9ea9"][i % 5],
                    } as CSSProperties
                  }
                />
              ))}
            </div>
            <div className={styles.translationCelebrationContent}>
              <span className={styles.translationCelebrationEmoji} aria-hidden="true">
                🎉
              </span>
              <span className={styles.translationEyebrow}>
                {t("A LITTLE EDIT. A BETTER ADVENTURE.")}
              </span>
              <h3 id="contribution-success-title">{t("Your contribution is in!")}</h3>
              <p className={styles.translationCelebrationThanks}>
                {t("Thank you for helping improve the Hebrew translation of {0}.", [catalog.title])}
              </p>
              <p>
                {t(
                  preview?.changes.length === 1
                    ? "Your correction is ready for review. Once approved for release, it can be included in the next patch version."
                    : "Your corrections are ready for review. Once approved for release, they can be included in the next patch version."
                )}
              </p>
              <div className={styles.translationCelebrationNext}>
                <strong>{t("What happens next?")}</strong>
                <p>
                  {t(
                    "The translation team reviews your changes. You can follow their feedback on your contribution."
                  )}
                </p>
              </div>
              <Button variant="outline" onClick={() => void openUrl(pr)}>
                {t("View your contribution ↗")}
              </Button>
            </div>
          </section>
        )}
        <div className={styles.translationFooter}>
          <div aria-live="polite">
            <span className={saved ? styles.savedDot : styles.savingDot} /> {t(message)}
            {draft && (
              <small>
                {t("{0} lines · based on {1}", [
                  draft.rows.length.toLocaleString(language),
                  `${draft.base_branch} / ${draft.base_sha.slice(0, 7)}`,
                ])}
              </small>
            )}
          </div>
          <div className={styles.translationFooterActions}>
            {pr ? (
              <Button onClick={() => void close()}>{t("Done — thank you!")}</Button>
            ) : preview ? (
              <>
                <Button variant="outline" disabled={busy} onClick={() => setPreview(null)}>
                  {t("Back to editing")}
                </Button>
                <Button
                  disabled={busy || sessionExpired || !botReady || !preview.changes.length || !!pr}
                  onClick={() => void submit()}
                >
                  {busy ? t("Submitting…") : t("Send corrections")}
                </Button>
              </>
            ) : (
              <Button disabled={!draft || busy || count === 0} onClick={() => void review()}>
                {busy ? t("Preparing…") : reviewLabel(count)}
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
