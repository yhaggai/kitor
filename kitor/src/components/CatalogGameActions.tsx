import { Store } from "@kitor/registry";
import { gogIcon, kitorIcon, steamIcon, useTranslation } from "@kitor/ui";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { invoke } from "@tauri-apps/api/core";
import { openUrl } from "@tauri-apps/plugin-opener";
import { ChevronDown, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import AddGameDialog from "@/components/AddGameDialog";
import {
  type SteamDownloadCapabilities,
  SteamDownloadDialog,
} from "@/components/dialogs/SteamDownloadDialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { gogStoreUrl } from "@/lib/gameAction";
import { useGogLibrary } from "@/store/gog";
import { useGogDownload } from "@/store/gogDownload";
import { useGogInstallFlow } from "@/store/gogInstallFlow";
import { useNativeSteam } from "@/store/nativeSteam";
import { useSteamStore } from "@/store/steam";
import { type Game, useAppStore } from "@/store/store";
import styles from "./CatalogGameActions.module.css";
import gameActionsStyles from "./GameActions.module.css";

type CatalogGameActionsProps = {
  scummvmId: string;
  scanInstallations: () => Promise<void>;
  steamAppId?: number | null;
  gogId?: number | null;
  gogInstallerPath?: string | null;
  addToCartUrl?: string | null;
};

export function CatalogGameActions({
  scummvmId,
  scanInstallations,
  steamAppId,
  gogId,
  gogInstallerPath,
  addToCartUrl,
}: CatalogGameActionsProps) {
  const { t } = useTranslation();
  const activeSteamApp = useGogInstallFlow((state) => state.target?.steamAppId);
  const steamInstalling = useGogDownload((state) => state.busy) && activeSteamApp === steamAppId;
  const steam = useSteamStore((state) => state.status);
  const gogGames = useAppStore((state) => state.gogGames);
  const gogLibraryLoaded = useGogLibrary((state) => state.loaded);
  const gogAuthenticated = useAppStore((state) => state.gogAuth.isAuthenticated);
  const ownsSteam = steamAppId != null && (steam.owned_app_ids?.includes(steamAppId) ?? false);
  const ownsGog = gogId != null && gogAuthenticated && gogGames.some((game) => game.id === gogId);
  const [capabilities, setCapabilities] = useState<SteamDownloadCapabilities | null>(null);
  const [downloadOpen, setDownloadOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [installSource, setInstallSource] = useState<Store | null>(null);
  const [waitingForClient, setWaitingForClient] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [installationNotFound, setInstallationNotFound] = useState(false);
  const [clientError, setClientError] = useState<string | null>(null);
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setCapabilities(null);
    if (steamAppId) {
      void invoke<SteamDownloadCapabilities>("get_steam_download_capabilities", {
        appId: steamAppId,
        gameId: scummvmId,
      })
        .then((value) => {
          if (active) setCapabilities(value);
        })
        .catch(() => {
          if (active) setCapabilities({ supported: false, title: "", games: [] });
        });
    }
    return () => {
      active = false;
    };
  }, [steamAppId, scummvmId]);

  async function chooseStore(provider: Store) {
    setError(null);
    if (provider === Store.Gog && gogId) {
      useGogInstallFlow.getState().show({
        gogId,
        gameId: scummvmId,
        purchaseUrl: addToCartUrl || gogStoreUrl(gogInstallerPath),
      });
      return;
    }
    if (provider !== Store.Steam || !steamAppId) return;
    if (capabilities?.supported) {
      if (steamInstalling) {
        useGogInstallFlow.getState().setOpen(true);
        return;
      }
      setDownloadOpen(true);
      return;
    }
    setOpening(true);
    try {
      await invoke("open_steam_client", { appId: steamAppId });
    } catch (err) {
      setError(String(err));
    } finally {
      setOpening(false);
    }
  }

  async function refreshGame() {
    if (refreshing) return;
    setRefreshing(true);
    setInstallationNotFound(false);
    setError(null);
    try {
      await scanInstallations();
      setInstallationNotFound(
        !useAppStore.getState().games.some((game) => game.scummvm_id === scummvmId)
      );
    } catch (err) {
      setError(String(err));
    } finally {
      setRefreshing(false);
    }
  }

  const [selectedStore, setSelectedStore] = useState<Store | null>(null);
  const primaryStore =
    selectedStore ?? (gogId && (ownsGog || !ownsSteam || !steamAppId) ? Store.Gog : Store.Steam);
  const waitingForSteam = primaryStore === Store.Steam && capabilities === null;
  const installLabel = (provider: Store) =>
    t(
      provider === Store.Steam
        ? capabilities?.supported || ownsSteam
          ? "Install from Steam"
          : steam.owned_app_ids === null
            ? "Play on Steam"
            : "Buy on Steam"
        : !gogAuthenticated || !gogLibraryLoaded
          ? "Play on GOG"
          : ownsGog
            ? "Install from GOG"
            : "Buy on GOG"
    );

  async function selectStore(provider: Store) {
    setError(null);
    if (provider === Store.Steam) {
      if (!steamAppId) return;
      if (capabilities?.supported) {
        setInstallSource(provider);
        return;
      }
      setOpening(true);
      try {
        if (!(await useNativeSteam.getState().ensureConnected())) return;
        const library = useSteamStore.getState();
        if (library.status.owned_app_ids === null) {
          if (!(await library.run("refresh_steam_library"))) {
            setError(useSteamStore.getState().error || "Library could not be loaded");
            return;
          }
        }
        const owned = useSteamStore.getState().status.owned_app_ids?.includes(steamAppId);
        if (owned) setInstallSource(provider);
        else await openUrl(`https://store.steampowered.com/app/${steamAppId}/`);
      } catch (err) {
        setError(String(err));
      } finally {
        setOpening(false);
      }
      return;
    }
    if (provider === Store.Gog && !ownsGog) {
      if (!gogAuthenticated || !useGogLibrary.getState().loaded) {
        await chooseStore(provider);
      } else {
        const url =
          addToCartUrl ||
          gogStoreUrl(gogInstallerPath) ||
          `https://www.gog.com/checkout/manual/${gogId}`;
        try {
          await openUrl(url);
        } catch (err) {
          setError(String(err));
        }
      }
      return;
    }
    setInstallSource(provider);
  }

  return (
    <div className={gameActionsStyles.gameActions}>
      {gogId || steamAppId ? (
        <div className={styles.installSplit}>
          <button
            type="button"
            dir="auto"
            className={`${gameActionsStyles.gameAction} ${gameActionsStyles.gameActionSolid} inline-flex items-center justify-center gap-2`}
            onClick={() => void selectStore(primaryStore)}
            disabled={opening || waitingForSteam}
            aria-busy={waitingForSteam || undefined}
          >
            <img
              src={primaryStore === Store.Steam ? steamIcon : gogIcon}
              alt=""
              className="h-6 w-6 shrink-0 object-contain"
            />
            {steamInstalling && primaryStore === Store.Steam
              ? t("Downloading…")
              : installLabel(primaryStore)}
          </button>
          {
            <DropdownMenu.Root>
              <DropdownMenu.Trigger asChild>
                <button
                  type="button"
                  className={`${gameActionsStyles.gameAction} ${styles.installArrow}`}
                  aria-label={t("Choose an install source")}
                  disabled={opening}
                >
                  <ChevronDown size={18} aria-hidden="true" />
                </button>
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content
                  align="end"
                  sideOffset={6}
                  className="z-50 min-w-44 rounded-md border bg-background p-1 shadow-lg"
                >
                  {Object.values(Store).map((provider) => (
                    <DropdownMenu.Item
                      key={provider}
                      dir="auto"
                      className="flex items-center gap-2 cursor-pointer rounded-sm px-3 py-2 text-sm text-foreground outline-none data-[highlighted]:bg-accent data-[disabled]:opacity-50"
                      disabled={provider === Store.Steam ? !steamAppId : !gogId}
                      onSelect={() => {
                        setError(null);
                        setSelectedStore(provider);
                        void selectStore(provider);
                      }}
                    >
                      <img
                        src={provider === Store.Steam ? steamIcon : gogIcon}
                        alt=""
                        className="h-6 w-6 shrink-0 object-contain"
                      />
                      {installLabel(provider)}
                    </DropdownMenu.Item>
                  ))}
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
          }
        </div>
      ) : addToCartUrl ? (
        <button
          type="button"
          className={`${gameActionsStyles.gameAction} ${gameActionsStyles.gameActionSolid}`}
          onClick={() => void openUrl(addToCartUrl).catch((err) => setError(String(err)))}
        >
          {t("Get the game")}
        </button>
      ) : null}
      <Button
        variant="outline"
        disabled={refreshing}
        aria-busy={refreshing}
        onClick={() => void refreshGame()}
      >
        <RefreshCw aria-hidden="true" className={refreshing ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
        {t(refreshing ? "Looking for the installed game…" : "Refresh game")}
      </Button>
      {installationNotFound && (
        <p role="status" className={gameActionsStyles.gameActionStatus}>
          {t("Kitor couldn't find the game installation.")}
        </p>
      )}
      {!ownsGog && !ownsSteam && (
        <button
          type="button"
          className={`${gameActionsStyles.gameAction} ${gameActionsStyles.gameActionOwn}`}
          onClick={() => setAddOpen(true)}
        >
          {t("I already have the game")}
        </button>
      )}
      {error && (
        <p role="alert" className={gameActionsStyles.gameActionStatus}>
          {error}
        </p>
      )}
      <Dialog
        open={installSource !== null}
        onOpenChange={(open) => {
          if (!open && !opening) setInstallSource(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("Choose how to install")}</DialogTitle>
            <DialogDescription>
              {t("Download with the store client or directly through Kitor.")}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <Button
              variant="default"
              disabled={opening || (installSource === Store.Steam && !capabilities?.supported)}
              onClick={() => {
                const provider = installSource;
                setInstallSource(null);
                if (provider) void chooseStore(provider);
              }}
            >
              <img src={kitorIcon} alt="" className="h-6 w-12 object-contain" />
              {t("Download with Kitor")}
            </Button>
            <Button
              variant="outline"
              disabled={opening}
              onClick={async () => {
                setOpening(true);
                setError(null);
                try {
                  if (installSource === Store.Steam) {
                    await invoke("open_steam_client", { appId: steamAppId });
                    setClientError(null);
                    setWaitingForClient(true);
                  } else await invoke("open_gog_client", { gameId: gogId });
                  setInstallSource(null);
                } catch (err) {
                  setError(String(err));
                } finally {
                  setOpening(false);
                }
              }}
            >
              <img
                src={installSource === Store.Steam ? steamIcon : gogIcon}
                alt=""
                className="h-6 w-6 object-contain"
              />
              {t(installSource === Store.Steam ? "Use Steam client" : "Use GOG Galaxy")}
            </Button>
            {installSource === Store.Steam && capabilities?.supported === false && (
              <p className="text-sm text-muted-foreground">
                {t("Direct download is not available for this game yet.")}
              </p>
            )}
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {t(error)}
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>
      <Dialog
        open={waitingForClient}
        onOpenChange={(open) => {
          if (!scanning) setWaitingForClient(open);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("Install the game through Steam")}</DialogTitle>
            <DialogDescription>
              {t(
                "After installing the game in Steam, return to this window and click “I installed the game”."
              )}
            </DialogDescription>
          </DialogHeader>
          <Button
            disabled={scanning}
            onClick={async () => {
              setScanning(true);
              setClientError(null);
              try {
                await invoke("scan_installed_games");
                const games = await invoke<Game[]>("get_games_with_patches");
                const installed = games.find((game) => game.scummvm_id === scummvmId);
                if (installed) {
                  setWaitingForClient(false);
                  const store = useAppStore.getState();
                  store.setGames(games);
                  store.setHighlightedGameId(installed.id);
                  store.setActiveTab("library");
                  window.scrollTo({ top: 0, behavior: "instant" });
                } else {
                  setClientError(
                    "The game was not found yet. Finish installing it in Steam, then try again."
                  );
                }
              } catch (err) {
                setClientError(String(err));
              } finally {
                setScanning(false);
              }
            }}
          >
            {t(scanning ? "Looking for the installed game…" : "I installed the game")}
          </Button>
          {clientError && (
            <p role="alert" className="text-sm text-destructive">
              {t(clientError)}
            </p>
          )}
        </DialogContent>
      </Dialog>
      {capabilities?.supported && steamAppId && (
        <SteamDownloadDialog
          open={downloadOpen}
          onOpenChange={setDownloadOpen}
          capabilities={capabilities}
          appId={steamAppId}
          gameId={scummvmId}
        />
      )}
      <AddGameDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        onAdded={async () => {
          useAppStore.getState().setGames(await invoke<Game[]>("get_games_with_patches"));
        }}
      />
    </div>
  );
}
