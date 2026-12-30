import { CollectionView, useGameNavigation, useTranslation } from "@kitor/ui";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { invoke } from "@tauri-apps/api/core";
import { open as openDialog } from "@tauri-apps/plugin-dialog";
import { ChevronDown, FolderSearch } from "lucide-react";
import { useEffect, useState } from "react";
import AddGameDialog from "@/components/AddGameDialog";
import BugReportDialog from "@/components/BugReportDialog";
import GameDetails from "@/components/GameDetails";
import RelatedGames from "@/components/RelatedGames";
import { Button } from "@/components/ui/button";
import { usePatchBrowserState } from "@/hooks/usePatchBrowserState";
import {
  type CatalogGame,
  catalogGameSummary,
  discoveryPatches,
  patchSummary,
} from "@/lib/presentation";
import { recentlyPlayed } from "@/lib/recentlyPlayed";

import { type Game, type Patch, useAppStore } from "@/store/store";

export default function PatchBrowser({ navigationResetKey }: { navigationResetKey?: number }) {
  const { t } = useTranslation();
  const { state, actions } = usePatchBrowserState();
  const { patches, loading, showAddDialog } = state;

  const { games, setGames } = useAppStore();
  const navigation = useGameNavigation(navigationResetKey);
  const selected = patches.find((patch) => patchSummary(patch).id === navigation.selectedId);
  const [catalogGames, setCatalogGames] = useState<CatalogGame[]>([]);
  const selectedCatalogGame = catalogGames.find(
    (game) => game.scummvm_id === navigation.selectedId
  );
  const [loadError, setLoadError] = useState<string>();
  const [failure, setFailure] = useState("");
  const [isScanning, setIsScanning] = useState(false);
  const [scanMessage, setScanMessage] = useState("");
  const [scanWarnings, setScanWarnings] = useState<string[]>([]);

  const handleScanGames = async (automatic: boolean) => {
    if (isScanning) return;
    setFailure("");
    setIsScanning(true);
    setScanMessage("");
    setScanWarnings([]);
    try {
      if (automatic) {
        const result = await invoke<{
          added_count: number;
          locations: string[];
          warnings: string[];
        }>("scan_installed_games");
        setScanMessage(
          result.locations.length === 0
            ? t("No Steam or GOG folders found. Try choosing a folder.")
            : t(
                "Scanned {0} locations. Added {1} games. Only recognized games are added; existing games are skipped.",
                [result.locations.length, result.added_count]
              )
        );
        setScanWarnings(result.warnings);
      } else {
        const selected = await openDialog({
          directory: true,
          multiple: false,
          title: t("Select folder to scan for games"),
        });
        if (!selected) return;
        const added = await invoke<unknown[]>("scan_games", { scanPath: selected });
        setScanMessage(
          t("Added {0} games. Only recognized games are added; existing games are skipped.", [
            added.length,
          ])
        );
      }
    } catch (error) {
      setFailure(String(error));
      setScanMessage(t("Scan failed: {0}", [String(error)]));
    } finally {
      try {
        setGames(await invoke<Game[]>("get_games_with_patches"));
      } catch (error) {
        setFailure(String(error));
        setScanWarnings((warnings) => [
          ...warnings,
          t("Could not refresh games: {0}", [String(error)]),
        ]);
      } finally {
        setIsScanning(false);
      }
    }
  };

  useEffect(() => {
    async function loadPatches() {
      try {
        actions.setLoading(true);
        setLoadError(undefined);
        const [allPatches, gamesWithoutPatches] = await Promise.all([
          invoke<Patch[]>("get_all_patches"),
          invoke<CatalogGame[]>("get_catalog_games_without_patches"),
        ]);
        setCatalogGames(gamesWithoutPatches);

        // Map status to patches
        const patchesWithStatus = allPatches.map((patch) => {
          const game = games.find((g) => g.scummvm_id === patch.scummvm_id);
          const isGameInstalled = !!game;
          const isPatchInstalled =
            (game?.health ? game.health.patch_status === "installed" : game?.is_patched === true) &&
            (game?.installed_patches?.some(
              (p) =>
                p.status === "active" &&
                p.language === patch.language &&
                p.version === patch.version
            ) ??
              false);

          return {
            ...patch,
            game_installed: isGameInstalled,
            patch_installed: isPatchInstalled,
            game_id: game?.id,
            cover_url: game?.cover_url || patch.cover_url,
          };
        });

        actions.setPatches(discoveryPatches(patchesWithStatus));
      } catch (error) {
        setFailure(String(error));
        console.error("Failed to load patches:", error);
        setLoadError(String(error));
      } finally {
        actions.setLoading(false);
      }
    }

    loadPatches();
  }, [games, actions]);

  return (
    <div ref={navigation.root}>
      <div hidden={!!(selected || selectedCatalogGame)}>
        <CollectionView
          navigationResetKey={navigationResetKey}
          collection="discovery"
          recentGames={recentlyPlayed(games, patches)}
          games={[...patches.map(patchSummary), ...catalogGames.map(catalogGameSummary)]}
          loading={loading}
          error={loadError}
          onOpen={navigation.open}
          toolbar={
            <DropdownMenu.Root modal={false}>
              <DropdownMenu.Trigger asChild>
                <Button variant="outline" disabled={isScanning}>
                  <FolderSearch className="mr-2 h-4 w-4" />
                  {isScanning ? t("Scanning...") : t("Scan for Games")}
                  <ChevronDown className="ml-2 h-4 w-4" />
                </Button>
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content
                  align="end"
                  sideOffset={6}
                  className="z-50 min-w-56 rounded-md border bg-popover p-1 text-popover-foreground shadow-md"
                >
                  <DropdownMenu.Item
                    disabled={isScanning}
                    onSelect={() => void handleScanGames(true)}
                    className="cursor-pointer rounded-sm px-3 py-2 text-sm outline-none focus:bg-accent focus:text-accent-foreground"
                  >
                    {t("Automatically find Steam & GOG games")}{" "}
                  </DropdownMenu.Item>
                  <DropdownMenu.Item
                    disabled={isScanning}
                    onSelect={() => void handleScanGames(false)}
                    className="cursor-pointer rounded-sm px-3 py-2 text-sm outline-none focus:bg-accent focus:text-accent-foreground"
                  >
                    {t("Choose a folder…")}{" "}
                  </DropdownMenu.Item>
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
          }
          feedback={
            <div aria-live="polite">
              {failure && <BugReportDialog details={failure} />}
              {isScanning && (
                <p className="text-sm text-muted-foreground">{t("Scanning game folders…")}</p>
              )}
              {scanMessage && <p className="text-sm text-muted-foreground">{scanMessage}</p>}
              {scanWarnings.length > 0 && (
                <details className="mt-2 text-sm">
                  <summary>
                    {t("Scan warnings (")}
                    {scanWarnings.length})
                  </summary>
                  <BugReportDialog details={scanWarnings.join("\n")} />
                  <ul className="mt-2 list-disc pl-5">
                    {scanWarnings.map((warning, index) => (
                      // biome-ignore lint/suspicious/noArrayIndexKey: Repeated warnings have no IDs and render as static text.
                      <li key={`${index}-${warning}`}>{warning}</li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
          }
        />
      </div>

      <AddGameDialog
        open={showAddDialog}
        onOpenChange={(open) => (open ? actions.showAddDialog() : actions.hideAddDialog())}
        onAdded={async () => {
          const updatedGames = (await invoke("get_games_with_patches")) as Game[];
          setGames(updatedGames);
        }}
      />

      {selectedCatalogGame && (
        <GameDetails
          key={selectedCatalogGame.scummvm_id}
          catalogGame={selectedCatalogGame}
          onRemove={async () => setGames(await invoke<Game[]>("get_games_with_patches"))}
          collection="discovery"
          onBack={navigation.back}
        />
      )}
      {selected && (
        <GameDetails
          key={selected.scummvm_id}
          patch={selected}
          onRemove={async () => setGames(await invoke<Game[]>("get_games_with_patches"))}
          collection="discovery"
          onBack={navigation.back}
        />
      )}
      {(selected?.scummvm_id ?? selectedCatalogGame?.scummvm_id) && (
        <RelatedGames
          currentId={selected?.scummvm_id ?? selectedCatalogGame?.scummvm_id}
          entries={[
            ...patches.map((patch) => ({ gameId: patch.scummvm_id, summary: patchSummary(patch) })),
            ...catalogGames.map((game) => ({
              gameId: game.scummvm_id,
              summary: catalogGameSummary(game),
            })),
          ]}
          onSelect={navigation.select}
        />
      )}
    </div>
  );
}
