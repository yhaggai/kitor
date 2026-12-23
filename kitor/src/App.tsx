import { AppShell, useTranslation } from "@kitor/ui";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { useCallback, useEffect, useRef, useState } from "react";
import AppUpdateDialog from "@/components/AppUpdateDialog";
import BugReportDialog from "@/components/BugReportDialog";
import ContributorAccount from "@/components/ContributorAccount";
import { GogInstallFlowDialog } from "@/components/dialogs/GogInstallFlowDialog";
import SteamConnectDialog from "@/components/dialogs/SteamConnectDialog";
import GameLibrary from "@/components/GameLibrary";
import PatchBrowser from "@/components/PatchBrowser";
import Settings from "@/components/Settings";
import TranslationRequestDialog from "@/components/TranslationRequestDialog";
import { refreshDescriptionFeed } from "@/lib/descriptionFeed";
import { refreshRegistryArtwork } from "@/lib/registryArtwork";
import { appUpdateStore } from "@/store/appUpdates";
import { useGogLibrary } from "@/store/gog";
import { useSteamStore } from "@/store/steam";
import type { Game, ScummVMDownloadProgress } from "@/store/store";
import { useAppStore } from "@/store/store";

type DownloadProgress = {
  percentage: number;
  downloaded: number;
  total: number;
};

type ScummVMStatus = {
  downloaded: boolean;
  path?: string;
  version?: string;
};

function LibraryApp() {
  const { t } = useTranslation();
  const [libraryStatus, setLibraryStatus] = useState<"loading" | "ready" | "error">("loading");
  const [navigationResetKey, setNavigationResetKey] = useState(0);
  useEffect(() => {
    void refreshDescriptionFeed();
    const timer = window.setInterval(refreshDescriptionFeed, 15 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    void appUpdateStore.getState().check();
  }, []);
  useEffect(() => {
    const unlisten = listen("gog-login-success", () => {
      useGogLibrary.getState().clear();
      void useGogLibrary.getState().refresh();
    });
    void useGogLibrary.getState().refresh();
    return () => {
      void unlisten.then((stop) => stop());
    };
  }, []);
  useEffect(() => {
    void useSteamStore.getState().run("refresh_steam_library");
  }, []);
  const {
    setGames,
    setScummVMReady,
    setScummVMVersion,
    setDownloadProgress,
    setScummVMDownloadProgress,
    scummvmDownloadInProgress,
    activeTab,
    setActiveTab,
  } = useAppStore();

  // Track download state for event listener (ref avoids stale closure)
  const isDownloadingRef = useRef(scummvmDownloadInProgress);
  useEffect(() => {
    isDownloadingRef.current = scummvmDownloadInProgress;
  }, [scummvmDownloadInProgress]);

  const loadGames = useCallback(async () => {
    try {
      await refreshRegistryArtwork();
      const games = await invoke<Game[]>("get_games_with_patches");
      setGames(games);
      setLibraryStatus("ready");
    } catch (error) {
      console.error("Failed to load games:", error);
      setLibraryStatus((status) => (status === "ready" ? status : "error"));
    }
  }, [setGames]);

  const checkScummVM = useCallback(async () => {
    try {
      const status = (await invoke("check_scummvm_status")) as ScummVMStatus;
      setScummVMReady(status.downloaded);
      setScummVMVersion(status.version || null);
    } catch (error) {
      console.error("Failed to check ScummVM:", error);
      setScummVMReady(false);
      setScummVMVersion(null);
    }
  }, [setScummVMReady, setScummVMVersion]);

  useEffect(() => {
    const initApp = async () => {
      void invoke("close_splashscreen").catch((error) => {
        console.error("Failed to close splash screen:", error);
      });
      void checkScummVM();
      await loadGames();
      // Discovery is independent of installed records and never blocks offline use.
      void invoke("refresh_patch_registry")
        .then(loadGames)
        .catch((error) => {
          console.info("Translation update check unavailable; using cached catalog:", error);
        });
    };

    initApp();

    const unlistenDownload = listen("download-progress", (event) => {
      setDownloadProgress(event.payload as DownloadProgress);
    });

    const unlistenScummVM = listen("scummvm-download-progress", (event) => {
      if (isDownloadingRef.current) {
        setScummVMDownloadProgress(event.payload as ScummVMDownloadProgress);
      }
    });

    return () => {
      unlistenDownload.then((fn) => fn());
      unlistenScummVM.then((fn) => fn());
    };
  }, [loadGames, checkScummVM, setDownloadProgress, setScummVMDownloadProgress]);

  return (
    <>
      <GogInstallFlowDialog />
      <SteamConnectDialog />
      <AppShell
        account={<ContributorAccount />}
        active={
          activeTab === "patches" ? "discovery" : activeTab === "settings" ? "settings" : "library"
        }
        onNavigate={(view) => {
          setNavigationResetKey((key) => key + 1);
          setActiveTab(view === "discovery" ? "patches" : view);
          window.scrollTo({ top: 0, behavior: "instant" });
        }}
        footer={
          <>
            <BugReportDialog />
            <TranslationRequestDialog />
          </>
        }
      >
        <AppUpdateDialog />
        <div hidden={activeTab !== "library"}>
          {libraryStatus === "ready" ? (
            <GameLibrary onRefresh={loadGames} navigationResetKey={navigationResetKey} />
          ) : libraryStatus === "loading" ? (
            <p className="p-6" role="status">
              {t("Loading game library…")}
            </p>
          ) : (
            <div className="space-y-2 p-6">
              <p role="alert">{t("Could not load the game library.")}</p>
              <button
                className="underline"
                type="button"
                onClick={() => {
                  setLibraryStatus("loading");
                  void loadGames();
                }}
              >
                {t("Try again")}
              </button>
            </div>
          )}
        </div>
        <div hidden={activeTab !== "patches"}>
          <PatchBrowser navigationResetKey={navigationResetKey} />
        </div>
        {activeTab === "settings" && <Settings />}
      </AppShell>
    </>
  );
}

function App() {
  const { t } = useTranslation();
  const [startup, setStartup] = useState<"checking" | "ready" | "failed">(
    isTauri() ? "checking" : "ready"
  );

  useEffect(() => {
    if (!isTauri()) return;
    let active = true;
    const showFailure = () => {
      if (!active) return;
      setStartup("failed");
      void invoke("close_splashscreen").catch(console.error);
    };

    void invoke<string | null>("get_startup_failure").then((failure) => {
      if (failure) showFailure();
      else if (active) setStartup("ready");
    }, showFailure);

    return () => {
      active = false;
    };
  }, []);

  if (startup === "checking") return null;
  if (startup === "ready") return <LibraryApp />;

  const message = t("Kitor could not start.");
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col items-start justify-center gap-4 px-6">
      <h1 className="text-2xl font-semibold">{message}</h1>
      <BugReportDialog details={message} />
    </main>
  );
}

export default App;
