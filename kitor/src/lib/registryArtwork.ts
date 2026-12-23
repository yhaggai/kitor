import type { RegistryArtwork } from "@kitor/registry/schema";
import { invoke } from "@tauri-apps/api/core";

let artwork: Record<string, RegistryArtwork> = {};

export function registryArtwork(id: string): RegistryArtwork | undefined {
  return artwork[id];
}

export async function refreshRegistryArtwork(
  load = () => invoke<Record<string, RegistryArtwork>>("get_registry_artwork")
) {
  try {
    artwork = await load();
  } catch {
    // Preserve cached artwork or fall back to bundled mappings on older clients.
  }
}
