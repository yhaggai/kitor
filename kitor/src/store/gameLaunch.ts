import type { PatchLanguage } from "@kitor/registry";
import { Channel, invoke } from "@tauri-apps/api/core";
import { create } from "zustand";

const useGameLaunch = create<{ active: ReadonlySet<number> }>(() => ({
  active: new Set(),
}));

export function useGameLaunchActive(gameId: number | null) {
  return useGameLaunch((state) => gameId !== null && state.active.has(gameId));
}

export async function launchGame(
  gameId: number,
  translationLanguage?: PatchLanguage
): Promise<boolean> {
  const { active } = useGameLaunch.getState();
  if (active.has(gameId)) return false;
  useGameLaunch.setState({ active: new Set(active).add(gameId) });

  let cleared = false;
  const clear = () => {
    if (cleared) return;
    cleared = true;
    const active = new Set(useGameLaunch.getState().active);
    active.delete(gameId);
    useGameLaunch.setState({ active });
  };

  const onExit = new Channel<null>();
  onExit.onmessage = clear;
  try {
    await invoke("launch_game", { gameId, onExit, translationLanguage });
    return true;
  } catch (error) {
    clear();
    throw error;
  }
}
