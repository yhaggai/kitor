import { useTranslation } from "@kitor/ui";
import flowDialogStyles from "@kitor/ui/components/FlowDialog.module.css";
import { invoke } from "@tauri-apps/api/core";
import { useCallback, useEffect, useState } from "react";
import { type Game, useAppStore } from "@/store/store";
import gameActionsStyles from "./GameActions.module.css";

type Status = "patch" | "missing" | "waiting" | "ready" | "unsupported";

export function ComiRemaster({ gameId, children }: { gameId: string; children: React.ReactNode }) {
  const { t } = useTranslation();
  const [edition, setEdition] = useState("hd");
  if (gameId !== "curse-of-monkey-island") return children;
  return (
    <>
      <label className={`${flowDialogStyles.field} w-full`}>
        {t("Game edition")}
        <select value={edition} onChange={(event) => setEdition(event.target.value)}>
          <option value="hd">{t("HD Remastered")}</option>
          <option value="classic">{t("Original edition")}</option>
        </select>
      </label>
      {edition === "hd" ? <RemasterActions /> : children}
    </>
  );
}

function RemasterActions() {
  const { t } = useTranslation();
  const [status, setStatus] = useState<Status>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const run = useCallback(async (action: string) => {
    setBusy(true);
    setError("");
    try {
      const result = await invoke<Status>("comi_remaster", { action });
      setStatus(result);
      if (action === "play" && result === "ready") {
        const games = await invoke<Game[]>("get_games_with_patches");
        useAppStore.getState().setGames(games);
      }
    } catch (cause) {
      setError(String(cause));
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    if (busy || error) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    async function check() {
      try {
        const result = await invoke<Status>("comi_remaster", { action: "status" });
        if (cancelled) return;
        if (result === "patch" && status === "waiting") {
          setStatus("patch");
          await run("apply");
          return;
        }
        setStatus(result);
        if (result === "waiting") timer = setTimeout(check, 5000);
      } catch (cause) {
        if (!cancelled) setError(String(cause));
      }
    }
    void check();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [busy, error, status, run]);

  if (status === "unsupported") return null;

  return (
    <div className="space-y-2">
      <button
        type="button"
        className={`${gameActionsStyles.gameAction} ${gameActionsStyles.gameActionPlay}`}
        disabled={busy || (!status && !error)}
        onClick={() => run(status === "ready" ? "play" : status === "patch" ? "apply" : "install")}
      >
        {status === "patch"
          ? busy
            ? t("Applying Hebrew artwork…")
            : t("Install Hebrew patch for HD")
          : status === "ready"
            ? t("Play Remastered in Hebrew")
            : busy
              ? t("Preparing remaster launcher…")
              : status === "waiting"
                ? t("Reopen remaster launcher")
                : t("Install HD and Hebrew patch")}
      </button>
      {status === "waiting" && (
        <p role="status">
          {t(
            "Choose Download and Install in the launcher, verify ownership and confirm the download. Kitor will enable Hebrew when the download finishes."
          )}
        </p>
      )}
      {status === "ready" && (
        <button
          type="button"
          className={`${gameActionsStyles.gameAction} ${gameActionsStyles.gameActionLink}`}
          disabled={busy}
          onClick={() => run("remove")}
        >
          {t("Remove HD Hebrew patch")}
        </button>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
